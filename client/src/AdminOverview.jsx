import React, { useEffect, useMemo, useState } from 'react';
import { Activity, Crown, Film, MessageSquare, Tv, Users, Play, Star, FileText, RefreshCw } from 'lucide-react';
import './AdminOverview.css';
const iconMap = [Users, Film, Crown, Tv, MessageSquare, FileText];
export function AdminOverview({ api }) {
  const [stats, setStats] = useState(null), [error, setError] = useState(''), [loading, setLoading] = useState(false);
  const load = async () => {
    setLoading(true); setError('');
    try { const r = await api.get('/admin/dashboard'); setStats(r.data); }
    catch (e) { setError(e.response?.data?.error || 'Statistikalarni yuklab bo‘lmadi'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);
  const cards = [
    ['Foydalanuvchilar', stats?.users], ['Kinolar / kontent', stats?.movies],
    ['Premium a’zolar', stats?.premiumUsers], ['Serial qismlari', stats?.episodeCount],
    ['Kommentariyalar', stats?.comments], ['Tekshirilayotgan to‘lovlar', stats?.pendingOrders],
  ];
  const categories = stats?.categories || [];
  const max = Math.max(1, ...categories.map(c => c.count || 0));
  return <section className="bey-admin-overview">
    <div className="bey-admin-overview-header"><div><span className="section-kicker">BEY MOVI · ANALYTICS</span><h2><Activity size={24}/> Dashboard PRO</h2><p>Haqiqiy MongoDB ma’lumotlari · tizim nazorati</p></div><button className="btn outline tiny" disabled={loading} onClick={load}><RefreshCw size={15}/> Yangilash</button></div>
    {error && <div className="error">{error}</div>}
    <div className="bey-admin-metrics">{cards.map(([title, value], i) => {
      const Icon = iconMap[i]; return <div key={title} className="bey-admin-metric"><span className="bey-admin-metric-icon"><Icon size={23}/></span><span>{title}</span><strong>{typeof value === 'number' ? value.toLocaleString('uz-UZ') : '—'}</strong></div>;
    })}</div>
    <div className="bey-admin-analytics-grid">
      <div className="bey-admin-analytics-panel"><h3>Kontent taqsimoti</h3>
        {categories.length ? categories.map(item => <div className="bey-admin-chart-row" key={item.category}><div><span>{item.category}</span><strong>{item.count}</strong></div><div className="bey-admin-chart-track"><div style={{ width: `${100 * (item.count || 0) / max}%` }}/></div></div>) : <p className="muted">Hali kontent yo‘q.</p>}
      </div>
      <div className="bey-admin-analytics-panel"><h3>So‘nggi kinolar</h3>
        {(stats?.recentMovies || []).length ? stats.recentMovies.map(m => <div className="bey-admin-recent" key={m._id}><Film size={16}/><span>{m.title}</span><strong>{m.published ? 'Nashrda' : 'Qoralama'}</strong></div>) : <p className="muted">Ma’lumot yo‘q.</p>}
      </div>
    </div>
  </section>;
}
