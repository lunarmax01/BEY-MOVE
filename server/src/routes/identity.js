import { Router } from 'express';
import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { OAuth2Client } from 'google-auth-library';
import User from '../models/User.js';
import AuthToken from '../models/AuthToken.js';
import { sendEmail, mailReady } from '../services/email.js';
import { requireAuth, publicUser } from '../middleware/auth.js';

const router = Router();
const limited = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false });
const googleClient = new OAuth2Client();
const hash = token => createHash('sha256').update(token).digest('hex');
const site = () => (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
const newToken = () => randomBytes(32).toString('hex');
const validPassword = value => typeof value === 'string' && value.length >= 12 && value.length <= 128;

async function makeToken(user, kind, minutes) {
  await AuthToken.deleteMany({ user: user._id, kind });
  const token = newToken();
  await AuthToken.create({ user: user._id, tokenHash: hash(token), kind, expiresAt: new Date(Date.now() + minutes * 60000) });
  return token;
}
async function sessionLogin(req, res, next, user) {
  req.session.regenerate(err => {
    if (err) return next(err);
    req.session.userId = String(user._id);
    req.session.sessionVersion = user.sessionVersion || 0;
    req.session.save(err => err ? next(err) : res.json({ user: publicUser(user) }));
  });
}
// Google Identity Services credential is VERIFIED on the server. Never trust client-provided profile/email.
// Sign In never creates accounts. Sign Up previews verified Google identity first,
// then requires the same verified credential with explicitly entered signup details.
router.post('/google', limited, async (req, res, next) => {
  try {
    if (!process.env.GOOGLE_CLIENT_ID) return res.status(503).json({ error: 'Google kirish sozlanmagan' });
    const { credential, action } = req.body || {};
    if (!['signin', 'preview', 'signup'].includes(action)) return res.status(400).json({ error: 'Google amal turi noto‘g‘ri' });
    if (typeof credential !== 'string' || credential.length > 5000) return res.status(400).json({ error: 'Google ma’lumotlari noto‘g‘ri' });
    let ticket;
    try {
      ticket = await googleClient.verifyIdToken({ idToken: credential, audience: process.env.GOOGLE_CLIENT_ID });
    } catch {
      return res.status(401).json({ error: 'Google tasdiqlash muvaffaqiyatsiz. Qayta urinib ko‘ring' });
    }
    const profile = ticket.getPayload();
    if (!profile?.sub || !profile.email || profile.email_verified !== true)
      return res.status(401).json({ error: 'Google emailingiz tasdiqlanmagan' });
    const email = String(profile.email).trim().toLowerCase();
    const existing = await User.findOne({ $or: [{ googleSub: profile.sub }, { email }] });

    if (action === 'signin') {
      if (!existing || existing.googleSub !== profile.sub)
        return res.status(404).json({ error: 'Bu Google akkaunti ro‘yxatdan o‘tmagan. Avval Sign Up qiling.' });
      if (existing.status !== 'ACTIVE') return res.status(403).json({ error: 'Akkauntingiz cheklangan' });
      return sessionLogin(req, res, next, existing);
    }
    if (existing) {
      return res.status(409).json({
        error: existing.googleSub === profile.sub
          ? 'Bu Google akkaunti allaqachon ro‘yxatdan o‘tgan. Sign In qiling.'
          : 'Bu email bilan akkaunt mavjud. Avval parol orqali kiring va Google hisobni xavfsiz bog‘lang.'
      });
    }
    if (action === 'preview') {
      // No user is created, and no Google profile values auto-fill signup inputs.
      return res.json({ googleVerified: true, email });
    }
    const name = String(req.body?.name || '').trim();
    const phoneValue = String(req.body?.phone || '').replace(/[\s()-]/g, '');
    const password = req.body?.password;
    if (name.length < 2 || name.length > 100 || !/^\+[1-9]\d{7,14}$/.test(phoneValue) ||
      !validPassword(password) || password !== req.body?.confirmPassword) {
      return res.status(400).json({ error: 'Ism, telefon va ikkala parolni tekshiring (parol kamida 12 belgi)' });
    }
    if (await User.exists({ phone: phoneValue })) return res.status(409).json({ error: 'Bu telefon raqami boshqa akkauntga ulangan' });
    const passwordHash = await bcrypt.hash(password, 12);
    let user;
    for (let i = 0; i < 5; i++) {
      try {
        user = await User.create({
          publicId: 'BEY-' + randomBytes(5).toString('hex').toUpperCase(),
          name, email, googleSub: profile.sub, phone: phoneValue,
          emailVerified: true, passwordHash,
        });
        break;
      } catch (error) {
        if (error.code !== 11000) throw error;
        if (!error.keyPattern?.publicId) return res.status(409).json({ error: 'Email, Google akkaunt yoki telefon allaqachon band' });
      }
    }
    if (!user) return res.status(409).json({ error: 'Akkaunt ID yaratilmadi, qayta urinib ko‘ring' });
    return sessionLogin(req, res, next, user);
  } catch (error) { next(error); }
});
router.post('/google/link', requireAuth, limited, async (req, res, next) => {
  try {
    if (!process.env.GOOGLE_CLIENT_ID) return res.sendStatus(503);
    const ticket = await googleClient.verifyIdToken({ idToken: String(req.body?.credential || ''), audience: process.env.GOOGLE_CLIENT_ID });
    const profile = ticket.getPayload();
    if (!profile?.email_verified || !profile.sub || profile.email?.toLowerCase() !== req.user.email) return res.status(403).json({ error: 'Google email akkaunt emaili bilan bir xil bo‘lishi kerak' });
    if (req.user.googleSub && req.user.googleSub !== profile.sub) return res.status(409).json({ error: 'Boshqa Google hisob bog‘langan' });
    const existing = await User.findById(req.user._id).select('+passwordHash');
    if (existing?.passwordHash && (!req.body?.currentPassword || !await bcrypt.compare(String(req.body.currentPassword), existing.passwordHash))) return res.status(401).json({ error: 'Google ulash uchun joriy parolni kiriting' });
    const user = await User.findOneAndUpdate({ _id: req.user._id, $or: [{ googleSub: null }, { googleSub: profile.sub }] }, { $set: { googleSub: profile.sub, emailVerified: true } }, { new: true });
    if (!user) return res.sendStatus(409);
    res.json({ user: publicUser(user) });
  } catch (error) { if (error.code === 11000) return res.sendStatus(409); next(error); }
});
router.post('/verify/request', limited, async (req, res, next) => {
  try {
    if (!mailReady()) return res.status(503).json({ error: 'Email xizmati sozlanmagan' });
    const email = String(req.body?.email || '').trim().toLowerCase();
    const user = await User.findOne({ email });
    if (user && user.emailVerified === false) {
      const token = await makeToken(user, 'VERIFY_EMAIL', 60);
      await sendEmail({ to: email, subject: 'BEY MOVI — Email tasdiqlash', text: `Emailni tasdiqlash: ${site()}/verify-email?token=${token}\nHavola 60 daqiqa amal qiladi.` });
    }
    res.json({ message: 'Agar akkaunt mavjud bo‘lsa, emailga havola yuborildi.' });
  } catch (error) { next(error); }
});
router.post('/verify/confirm', limited, async (req, res, next) => {
  try {
    const token = req.body?.token;
    if (!/^[a-f0-9]{64}$/.test(String(token || ''))) return res.status(400).json({ error: 'Havola yaroqsiz' });
    const record = await AuthToken.findOneAndDelete({ tokenHash: hash(token), kind: 'VERIFY_EMAIL', expiresAt: { $gt: new Date() } });
    if (!record) return res.status(400).json({ error: 'Havola eskirgan yoki ishlatilgan' });
    await User.updateOne({ _id: record.user }, { $set: { emailVerified: true } });
    res.json({ message: 'Email tasdiqlandi. Endi kirishingiz mumkin.' });
  } catch (error) { next(error); }
});
router.post('/admin/email/request', requireAuth, limited, async (req, res, next) => {
  try {
    if (!['ADMIN', 'SUPER_ADMIN'].includes(req.user.role)) return res.sendStatus(403);
    if (!mailReady()) return res.status(503).json({ error: 'Email xizmati sozlanmagan' });
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.currentPassword || '');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Email noto‘g‘ri' });
    if (await User.exists({ email })) return res.status(409).json({ error: 'Email allaqachon band' });
    const admin = await User.findById(req.user._id).select('+passwordHash');
    if (!admin.passwordHash || !await bcrypt.compare(password, admin.passwordHash)) return res.status(401).json({ error: 'Joriy parol noto‘g‘ri' });
    const token = newToken();
    await AuthToken.deleteMany({ user: admin._id, kind: 'ADMIN_EMAIL_CHANGE' });
    await AuthToken.create({ user: admin._id, kind: 'ADMIN_EMAIL_CHANGE', tokenHash: hash(token), pendingEmail: email, expiresAt: new Date(Date.now() + 30 * 60000) });
    await sendEmail({ to: email, subject: 'BEY MOVI — Admin emailni o‘zgartirish', text: `Yangi emailni tasdiqlang: ${site()}/admin-email-confirm?token=${token}\nHavola 30 daqiqa amal qiladi.` });
    res.json({ message: 'Yangi emailga tasdiqlash havolasi yuborildi' });
  } catch (error) { next(error); }
});
router.post('/admin/email/confirm', limited, async (req, res, next) => {
  try {
    const token = String(req.body?.token || '');
    if (!/^[a-f0-9]{64}$/.test(token)) return res.sendStatus(400);
    const record = await AuthToken.findOneAndDelete({ kind: 'ADMIN_EMAIL_CHANGE', tokenHash: hash(token), expiresAt: { $gt: new Date() } });
    if (!record) return res.status(400).json({ error: 'Havola eskirgan yoki ishlatilgan' });
    const admin = await User.findOne({ _id: record.user, role: { $in: ['ADMIN', 'SUPER_ADMIN'] }, status: 'ACTIVE' });
    if (!admin) return res.sendStatus(403);
    admin.email = record.pendingEmail;
    admin.googleSub = null; // Previously-linked Google identity is not automatically trusted for the new email.
    admin.emailVerified = true;
    admin.sessionVersion = (admin.sessionVersion || 0) + 1;
    await admin.save();
    res.json({ message: 'Admin email yangilandi. Qayta kiring.' });
  } catch (error) { if (error.code === 11000) return res.status(409).json({ error: 'Email band' }); next(error); }
});
router.post('/password/forgot', limited, async (req, res, next) => {
  try {
    if (!mailReady()) return res.status(503).json({ error: 'Email xizmati sozlanmagan' });
    const email = String(req.body?.email || '').trim().toLowerCase();
    const user = await User.findOne({ email }).select('+passwordHash');
    if (user?.passwordHash && user.status === 'ACTIVE') {
      const token = await makeToken(user, 'RESET_PASSWORD', 30);
      await sendEmail({ to: email, subject: 'BEY MOVI — Parolni tiklash', text: `Parolni tiklash: ${site()}/reset-password?token=${token}\nHavola 30 daqiqa amal qiladi. Bu siz bo‘lmasangiz, e’tibor bermang.` });
    }
    res.json({ message: 'Agar email mavjud bo‘lsa, parol tiklash havolasi yuborildi.' });
  } catch (error) { next(error); }
});
router.post('/password/reset', limited, async (req, res, next) => {
  try {
    const { token, newPassword } = req.body || {};
    if (!/^[a-f0-9]{64}$/.test(String(token || '')) || !validPassword(newPassword)) return res.status(400).json({ error: 'Havola yoki parol noto‘g‘ri (kamida 12 belgi)' });
    const record = await AuthToken.findOneAndDelete({ tokenHash: hash(token), kind: 'RESET_PASSWORD', expiresAt: { $gt: new Date() } });
    if (!record) return res.status(400).json({ error: 'Havola eskirgan yoki ishlatilgan' });
    const user = await User.findById(record.user).select('+passwordHash');
    if (!user || user.status !== 'ACTIVE') return res.sendStatus(400);
    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.sessionVersion = (user.sessionVersion || 0) + 1;
    await user.save();
    await AuthToken.deleteMany({ user: user._id });
    res.json({ message: 'Parol almashtirildi. Qaytadan kiring.' });
  } catch (error) { next(error); }
});
export default router;
