import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ShieldCheck, Mail, KeyRound, LockKeyhole, Eye, EyeOff } from 'lucide-react';
import './IdentityUI.css';

const googleId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

export function GoogleSignIn({ api, mode = 'signin', onSuccess }) {
  const ref = useRef(null);
  const callback = useRef(onSuccess);
  const [error, setError] = useState('');
  callback.current = onSuccess;
  useEffect(() => {
    if (!googleId) return;
    let active = true;
    let script;
    const render = () => {
      if (!active || !ref.current || !window.google?.accounts?.id) return;
      ref.current.replaceChildren();
      window.google.accounts.id.initialize({
        client_id: googleId,
        callback: async ({ credential }) => {
          if (!active) return;
          setError('');
          try {
            if (mode === 'signup') {
              // Verify identity without creating a user yet; registration fields remain manual.
              const r = await api.post('/identity/google', { action: 'preview', credential });
              callback.current({ ...r.data, credential });
            } else {
              const r = await api.post('/identity/google', { action: 'signin', credential });
              callback.current(r.data);
            }
          } catch (e) {
            if (active) setError(e.response?.data?.error || 'Google tasdiqlash bajarilmadi');
          }
        },
        ux_mode: 'popup',
        auto_select: false,
      });
      // Official Google Identity Services icon button, with circular shape.
      window.google.accounts.id.renderButton(ref.current, {
        type: 'icon', shape: 'circle', theme: 'filled_black', size: 'large',
        click_listener: () => setError(''),
      });
    };
    if (window.google?.accounts?.id) render();
    else {
      script = document.querySelector('script[data-bey-google]');
      if (!script) {
        script = document.createElement('script');
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true; script.defer = true; script.dataset.beyGoogle = '1';
        document.head.appendChild(script);
      }
      script.addEventListener('load', render);
    }
    return () => { active = false; if (script) script.removeEventListener('load', render); };
  }, [api, mode]);
  return <div className="bey-google-login">
    {googleId ? <><div ref={ref} className="bey-google-button" aria-label="Google orqali davom etish" />{error && <p role="alert" className="bey-identity-error">{error}</p>}</>
      : <p className="bey-identity-note">Google kirish uchun VITE_GOOGLE_CLIENT_ID sozlang.</p>}
  </div>;
}

const phoneCountries = [
  { id:'UZ',flag:'🇺🇿',name:'O‘zbekiston',code:'998',mask:'##-###-##-##',length:9 },
  { id:'RU',flag:'🇷🇺',name:'Rossiya',code:'7',mask:'(###) ###-##-##',length:10 },
  { id:'KZ',flag:'🇰🇿',name:'Qozog‘iston',code:'7',mask:'(###) ###-##-##',length:10 },
  { id:'KG',flag:'🇰🇬',name:'Qirg‘iziston',code:'996',mask:'###-###-###',length:9 },
  { id:'TJ',flag:'🇹🇯',name:'Tojikiston',code:'992',mask:'##-###-##-##',length:9 },
  { id:'TM',flag:'🇹🇲',name:'Turkmaniston',code:'993',mask:'##-######',length:8 },
  { id:'AZ',flag:'🇦🇿',name:'Ozarbayjon',code:'994',mask:'##-###-##-##',length:9 },
  { id:'TR',flag:'🇹🇷',name:'Turkiya',code:'90',mask:'###-###-##-##',length:10 },
  { id:'AE',flag:'🇦🇪',name:'BAA',code:'971',mask:'##-###-####',length:9 },
  { id:'US',flag:'🇺🇸',name:'AQSH',code:'1',mask:'(###) ###-####',length:10 },
  { id:'GB',flag:'🇬🇧',name:'Britaniya',code:'44',mask:'####-######',length:10 },
  { id:'DE',flag:'🇩🇪',name:'Germaniya',code:'49',mask:'###-########',length:11 },
  { id:'KR',flag:'🇰🇷',name:'Janubiy Koreya',code:'82',mask:'##-####-####',length:10 },
  { id:'IN',flag:'🇮🇳',name:'Hindiston',code:'91',mask:'#####-#####',length:10 },
  { id:'CN',flag:'🇨🇳',name:'Xitoy',code:'86',mask:'###-####-####',length:11 },
  { id:'FR',flag:'🇫🇷',name:'Fransiya',code:'33',mask:'#-##-##-##-##',length:9 },
  { id:'JP',flag:'🇯🇵',name:'Yaponiya',code:'81',mask:'##-####-####',length:10 },
  { id:'SA',flag:'🇸🇦',name:'Saudiya Arabistoni',code:'966',mask:'##-###-####',length:9 },
  { id:'PK',flag:'🇵🇰',name:'Pokiston',code:'92',mask:'###-#######',length:10 },
  { id:'UA',flag:'🇺🇦',name:'Ukraina',code:'380',mask:'##-###-##-##',length:9 },
];
function detectCountry() {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const tzMap = { 'Asia/Tashkent':'UZ', 'Asia/Bishkek':'KG', 'Europe/Moscow':'RU', 'Asia/Almaty':'KZ', 'Asia/Dushanbe':'TJ', 'Asia/Ashgabat':'TM' };
  if (tzMap[timezone]) return tzMap[timezone];
  const locale = navigator.language || 'uz-UZ';
  const region = locale.split('-')[1]?.toUpperCase();
  return phoneCountries.find(c => c.id === region)?.id || 'UZ';
}
function maskDigits(digits, mask) {
  let index=0, result='';
  for (const ch of mask) {
    if (index >= digits.length) break;
    if (ch === '#') result += digits[index++];
    else result += ch;
  }
  return result.replace(/[- (]+$/, '');
}
export function CountryPhoneInput({ value = '', onChange }) {
  const [countryId,setCountryId] = useState(detectCountry);
  const [digits,setDigits] = useState('');
  const country = phoneCountries.find(c => c.id === countryId) || phoneCountries[0];
  const update = (raw, target = country) => {
    let d = String(raw).replace(/\D/g,'');
    // Pasted international number: auto-select a matching non-ambiguous country code.
    if (String(raw).trim().startsWith('+')) {
      const match = [...phoneCountries].sort((a,b)=>b.code.length-a.code.length).find(c=>d.startsWith(c.code));
      if (match && match.code !== '7' && match.id !== countryId) {
        setCountryId(match.id);
        target = match;
      }
      if (d.startsWith(target.code)) d = d.slice(target.code.length);
    }
    if (target.id==='UZ' && d.startsWith('998') && d.length>9) d=d.slice(3);
    d=d.slice(0,target.length);
    setDigits(d);
    onChange(d.length===target.length ? '+'+target.code+d : '');
  };
  return <div className="field bey-phone-field">
    <span>Telefon raqamingiz</span>
    <div className="bey-phone-row">
      <select aria-label="Davlat kodi" value={countryId} onChange={e=>{const next=phoneCountries.find(c=>c.id===e.target.value);setCountryId(next.id);setDigits('');onChange('');}}>
        {phoneCountries.map(c=><option key={c.id} value={c.id}>{c.flag} {c.name} +{c.code}</option>)}
      </select>
      <div className="bey-phone-input"><b>+{country.code}</b><input type="tel" name="bey-phone" autoComplete="off" inputMode="numeric" aria-label="Telefon raqamingiz" value={maskDigits(digits,country.mask)} onChange={e=>update(e.target.value)} placeholder={country.mask.replace(/#/g,'_')} /></div>
    </div>
    <small className="bey-phone-hint">{digits.length}/{country.length} raqam · {country.flag} {country.name}</small>
  </div>;
}
export function PasswordInput({label, value, onChange, name}) {
  const [visible,setVisible] = useState(false);
  return <label className="field bey-pass-field"><span>{label}</span><div className="bey-password-row"><input type={visible?'text':'password'} required autoComplete="new-password" name={name} maxLength={128} value={value} onChange={e=>onChange(e.target.value)} placeholder="Parolni kiriting"/><button type="button" className="bey-pass-toggle" aria-label={visible?'Parolni yashirish':'Parolni ko‘rsatish'} onClick={()=>setVisible(v=>!v)}>{visible?<EyeOff size={19}/>:<Eye size={19}/>}</button></div></label>;
}

export function IdentityPage({ api, mode }) {
  const nav = useNavigate(), loc = useLocation();
  const token = new URLSearchParams(loc.search).get('token') || '';
  const [email, setEmail] = useState(''), [password, setPassword] = useState('');
  const [error, setError] = useState(''), [done, setDone] = useState(''), [busy, setBusy] = useState(false);
  async function send(e) {
    e.preventDefault(); setError(''); setDone(''); setBusy(true);
    const endpoints = {
      'forgot': ['/identity/password/forgot', { email }],
      'reset': ['/identity/password/reset', { token, newPassword: password }],
      'verify': ['/identity/verify/confirm', { token }],
      'verify-request': ['/identity/verify/request', { email }],
      'admin-email-confirm': ['/identity/admin/email/confirm', { token }],
    };
    try {
      const [url, data] = endpoints[mode];
      const r = await api.post(url, data);
      setDone(r.data.message || 'Muvaffaqiyatli bajarildi');
    } catch (e) { setError(e.response?.data?.error || 'Server bilan bog‘lanib bo‘lmadi'); }
    finally { setBusy(false); }
  }
  const titles = { forgot: 'Parolni unutdingizmi?', reset: 'Yangi parol', verify: 'Emailni tasdiqlash', 'verify-request': 'Tasdiqlash xatini qayta yuborish', 'admin-email-confirm': 'Yangi admin emailini tasdiqlash' };
  return <main className="auth-page"><form className="auth-card bey-identity-card" onSubmit={send}>
    <ShieldCheck size={32} color="#ef263e" /><h1>{titles[mode]}</h1>
    <p className="muted">BEY MOVI xavfsiz akkaunt boshqaruvi</p>
    {['forgot','verify-request'].includes(mode) && <label className="field"><span>Email</span><input type="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>}
    {mode === 'reset' && <label className="field"><span>Yangi parol (kamida 12 belgi)</span><input type="password" required minLength={12} maxLength={128} value={password} onChange={e => setPassword(e.target.value)} /></label>}
    {['verify','reset','admin-email-confirm'].includes(mode) && !token && <p role="alert" className="bey-identity-error">Havola tokeni topilmadi</p>}
    {error && <p role="alert" className="bey-identity-error">{error}</p>}
    {done && <p className="bey-identity-success">{done}</p>}
    <button className="btn red wide" disabled={busy || (['verify','reset','admin-email-confirm'].includes(mode) && !token)}>{busy ? 'Tekshirilmoqda...' : 'Tasdiqlash'}</button>
    <Link to="/signin">Kirish sahifasiga qaytish</Link>
  </form></main>;
}

export function AdminSecurity({ api, currentUser }) {
  const [password, setPassword] = useState({ oldPassword: '', newPassword: '' });
  const [email, setEmail] = useState({ email: '', currentPassword: '' });
  const [busy, setBusy] = useState(false);
  if (!['ADMIN','SUPER_ADMIN'].includes(currentUser?.role)) return null;
  async function changePassword(e) {
    e.preventDefault(); setBusy(true);
    try { await api.post('/auth/change-password', password); toast.success('Parol yangilandi. Qaytadan kiring.'); window.location.assign('/signin'); }
    catch (err) { toast.error(err.response?.data?.error || 'Parol o‘zgarmadi'); }
    finally { setBusy(false); }
  }
  async function changeEmail(e) {
    e.preventDefault(); setBusy(true);
    try { const r = await api.post('/identity/admin/email/request', email); toast.success(r.data.message); setEmail({ email: '', currentPassword: '' }); }
    catch (err) { toast.error(err.response?.data?.error || 'Email o‘zgarmadi'); }
    finally { setBusy(false); }
  }
  return <section className="bey-admin-security" id="admin-security">
    <div><span className="section-kicker">BEY MOVI · SECURITY</span><h2><LockKeyhole size={24}/> Admin xavfsizlik markazi</h2><p>Akkauntingiz: {currentUser.email}. Yangi parol yoki emailni tasdiqlash orqali o‘zgartiring.</p></div>
    <div className="bey-admin-security-grid">
      <form onSubmit={changePassword} className="panel"><h3><KeyRound size={19}/> Parolni almashtirish</h3>
        <label className="field"><span>Joriy parol</span><input required type="password" autoComplete="current-password" value={password.oldPassword} onChange={e=>setPassword(v=>({...v,oldPassword:e.target.value}))}/></label>
        <label className="field"><span>Yangi parol (12+ belgi)</span><input required minLength={12} type="password" autoComplete="new-password" value={password.newPassword} onChange={e=>setPassword(v=>({...v,newPassword:e.target.value}))}/></label>
        <button className="btn red" disabled={busy}>Parolni yangilash</button>
      </form>
      <form onSubmit={changeEmail} className="panel"><h3><Mail size={19}/> Admin emailni almashtirish</h3>
        <label className="field"><span>Yangi email</span><input required type="email" value={email.email} onChange={e=>setEmail(v=>({...v,email:e.target.value}))}/></label>
        <label className="field"><span>Joriy parol</span><input required type="password" autoComplete="current-password" value={email.currentPassword} onChange={e=>setEmail(v=>({...v,currentPassword:e.target.value}))}/></label>
        <p className="muted">Yangi emailga 30 daqiqalik tasdiqlash havolasi yuboriladi.</p><button className="btn outline" disabled={busy}>Tasdiqlash xatini yuborish</button>
      </form>
    </div>
  </section>;
}


// Google has already verified the email. Phone and birthday are optional and
// provided by the user, not taken from the Google ID token.
export function CompleteGoogleProfile({ api, user, setUser }) {
  const nav = useNavigate();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [birthday, setBirthday] = useState(user?.dateOfBirth ? new Date(user.dateOfBirth).toISOString().slice(0,10) : '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const optional = !phone.trim() || !birthday;
  async function save(e) {
    e.preventDefault();
    setSaving(true); setError('');
    try {
      // A single initial save also starts the existing 30-day profile edit interval.
      const r = await api.patch('/auth/profile', { name: name.trim(), phone, dateOfBirth: birthday });
      setUser(r.data.user);
      toast.success('Profilingiz to‘ldirildi');
      nav('/profile', { replace: true });
    } catch (e) { setError(e.response?.data?.error || 'Ma’lumotlarni saqlab bo‘lmadi'); }
    finally { setSaving(false); }
  }
  async function skip() {
    setSaving(true); setError('');
    try {
      const r = await api.post('/auth/profile/skip-setup');
      setUser(r.data.user);
      nav('/profile', { replace: true });
    } catch (e) { setError(e.response?.data?.error || 'So‘rov bajarilmadi'); }
    finally { setSaving(false); }
  }
  if (!user) return null;
  return <main className="auth-page"><div className="auth-card bey-onboarding-card">
    <ShieldCheck size={34} color="#ef263e"/>
    <span className="section-kicker">BEY MOVI · GOOGLE</span>
    <h1>Profilingizni to‘ldiring</h1>
    <p className="muted">Google orqali muvaffaqiyatli kirdingiz. Ismingiz va emailingiz Google hisobingizdan olindi. Telefon va tug‘ilgan sanani o‘zingiz kiriting yoki hozircha o‘tkazib yuboring.</p>
    <div className="bey-google-email"><Mail size={17}/><span>{user.email} · Tasdiqlangan</span></div>
    <form onSubmit={save} className="bey-onboarding-form">
      <label className="field"><span>Ism</span><input required minLength={2} maxLength={100} value={name} onChange={e=>setName(e.target.value)}/></label>
      <label className="field"><span>Telefon (ixtiyoriy, +998...)</span><input type="tel" autoComplete="tel" placeholder="+998901234567" value={phone} onChange={e=>setPhone(e.target.value)}/></label>
      <label className="field"><span>Tug‘ilgan sana (ixtiyoriy)</span><input type="date" max={new Date().toISOString().slice(0,10)} value={birthday} onChange={e=>setBirthday(e.target.value)}/></label>
      <p className="muted bey-identity-note">Yosh cheklangan kontentga kirish tug‘ilgan sana tekshiruvidan o‘tadi. Ma’lumotlarni saqlagandan so‘ng 30 kunlik tahrir cheklovi amal qiladi.</p>
      {optional && <p className="bey-identity-note">Hozir to‘liq saqlash uchun telefon va tug‘ilgan sanani kiriting. Xohlasangiz, bu bosqichni o‘tkazib yuboring va profilingizda keyinroq to‘ldiring.</p>}
      {error && <p role="alert" className="bey-identity-error">{error}</p>}
      <button className="btn red wide" type="submit" disabled={saving || optional}>{saving ? 'Saqlanmoqda...' : 'Profilni saqlash'}</button>
    </form>
    <button className="btn outline wide" type="button" disabled={saving} onClick={skip}>Hozircha o‘tkazib yuborish</button>
  </div></main>;
}
