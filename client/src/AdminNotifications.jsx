import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, Clock3, CreditCard, ReceiptText, ShieldCheck, UserPlus, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import './AdminNotifications.css';

const ICONS = {
  PREMIUM_RECEIPT: ReceiptText,
  PREMIUM_APPROVED: ShieldCheck,
  PREMIUM_REJECTED: ReceiptText,
  CLICK_PAYMENT: CreditCard,
  USER_REGISTERED: UserPlus,
  HOURLY_REPORT: Clock3,
};

export default function AdminNotifications({ api, compact = false }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const container = useRef(null);
  const navigate = useNavigate();
  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/notifications', { params: { limit: 60 } });
      setItems(Array.isArray(data.notifications) ? data.notifications : []);
      setUnread(Number(data.unread) || 0);
      setError('');
    } catch (e) { setError(e.response?.data?.error || 'Bildirishnomalarni yuklab bo‘lmadi'); }
  }, [api]);

  useEffect(() => {
    load();
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') load(); }, 20000);
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', onFocus); };
  }, [load]);
  useEffect(() => {
    if (!open) return;
    const onKey = event => { if (event.key === 'Escape') setOpen(false); };
    const onOutside = event => { if (!container.current?.contains(event.target)) setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onOutside);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onOutside); };
  }, [open]);

  async function visit(item) {
    try { if (!item.read) await api.patch(`/admin/notifications/${item._id}/read`); }
    catch { /* Navigation still works if read state update fails. */ }
    setOpen(false);
    navigate(item.target.startsWith('/admin?') ? item.target : '/admin');
    if (window.location.pathname === '/admin') window.scrollTo({ top: 0, behavior: 'smooth' });
    load();
  }
  async function markAll() {
    setBusy(true);
    try { await api.patch('/admin/notifications/read-all'); await load(); }
    catch (e) { setError(e.response?.data?.error || 'O‘qildi holatini saqlab bo‘lmadi'); }
    finally { setBusy(false); }
  }

  return <div className={'admin-bell-wrap' + (compact ? ' compact' : '')} ref={container}>
    <button className="admin-bell-button" type="button" aria-label={`Admin bildirishnomalari, ${unread} ta o‘qilmagan`} aria-expanded={open} title="Bildirishnomalar" onClick={() => { setOpen(v => !v); if (!open) load(); }}>
      <Bell size={21}/>{unread > 0 && <span className="admin-bell-count">{unread > 99 ? '99+' : unread}</span>}
    </button>
    <AnimatePresence>
      {open && <motion.section className="admin-bell-panel" role="dialog" aria-label="Admin bildirishnomalari" initial={{ opacity: 0, y: 12, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: .98 }} transition={{ duration: .18 }}>
        <header><div><strong>Bildirishnomalar</strong><small>{unread} ta o‘qilmagan xabar</small></div><button type="button" onClick={() => setOpen(false)} aria-label="Yopish"><X size={18}/></button></header>
        <div className="admin-bell-toolbar"><button type="button" disabled={!unread || busy} onClick={markAll}><CheckCheck size={15}/> Barchasini o‘qildi qilish</button></div>
        {error && <p className="admin-bell-error">{error}</p>}
        <div className="admin-bell-list">
          {items.length ? items.map(item => { const Icon = ICONS[item.type] || Bell; return <button type="button" key={item._id} onClick={() => visit(item)} className={'admin-bell-item' + (!item.read ? ' unread' : '')}>
            <span className="admin-bell-icon"><Icon size={19}/></span><span className="admin-bell-copy"><strong>{item.title}</strong><span>{item.message}</span><small>{new Date(item.createdAt).toLocaleString('uz-UZ')}</small></span>{!item.read && <i aria-label="O‘qilmagan"/>}
          </button>; }) : <p className="admin-bell-empty">Hozircha bildirishnoma yo‘q.</p>}
        </div>
      </motion.section>}
    </AnimatePresence>
  </div>;
}
