import { Router } from 'express';
import mongoose from 'mongoose';
import AdminNotification from '../models/AdminNotification.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireAdmin);
const fields = 'type title message target amount metadata createdAt readBy';

router.get('/', async (req, res, next) => {
  try {
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 40));
    const [items, unread] = await Promise.all([
      AdminNotification.find().sort({ createdAt: -1 }).limit(limit).select(fields).lean(),
      AdminNotification.countDocuments({ readBy: { $ne: req.user._id } }),
    ]);
    const uid = String(req.user._id);
    res.set('Cache-Control', 'no-store');
    res.json({ unread, notifications: items.map(({ readBy, ...item }) => ({ ...item, read: (readBy || []).some(id => String(id) === uid) })) });
  } catch (error) { next(error); }
});
router.patch('/read-all', async (req, res, next) => {
  try {
    await AdminNotification.updateMany({ readBy: { $ne: req.user._id } }, { $addToSet: { readBy: req.user._id } });
    res.json({ success: true });
  } catch (error) { next(error); }
});
router.patch('/:id/read', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Xabar ID noto‘g‘ri' });
    const result = await AdminNotification.updateOne({ _id: req.params.id }, { $addToSet: { readBy: req.user._id } });
    if (!result.matchedCount) return res.sendStatus(404);
    res.json({ success: true });
  } catch (error) { next(error); }
});
export default router;
