import React, { useEffect, useState } from 'react';
import { ShieldCheck, Users, MessageSquare, Trash2, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import './AdminManagement.css';
export function AdminManagement({api, currentUser}) {
  const [users,setUsers]=useState([]), [comments,setComments]=useState([]), [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const admin = currentUser?.role === 'SUPER_ADMIN';
  const load=async()=>{
    try {
      const [a,b]=await Promise.all([api.get('/admin/users'),api.get('/admin/comments')]);
      setUsers(a.data.users || []);setComments(b.data.comments || []);setError('');
    } catch(e){setError(e.response?.data?.error || 'Ma’lumotlarni yuklab bo‘lmadi');}
  };
  useEffect(()=>{load()},[]);
  async function patch(user,field,value){
    if (!window.confirm(`${user.name} uchun ${field} = ${value} bo‘lsinmi?`)) return;
    setBusy(true);
    try {await api.patch(`/admin/users/${user._id}`,{[field]:value});toast.success('Foydalanuvchi yangilandi');await load();}
    catch(e){toast.error(e.response?.data?.error || 'Ruxsat yo‘q');}
    finally{setBusy(false);}
  }
  async function remove(comment){
    if(!window.confirm('Kommentariyani butunlay o‘chirasizmi?'))return;
    setBusy(true);
    try{await api.delete(`/admin/comments/${comment.id}`);toast.success('Kommentariya o‘chirildi');await load()}
    catch(e){toast.error(e.response?.data?.error || 'O‘chirib bo‘lmadi')}
    finally{setBusy(false)}
  }
  return <section className="bey-admin-manage" id="admin-users">
    <header><div><span className="section-kicker">BEY MOVI · MODERATION</span><h2><ShieldCheck/> Foydalanuvchi va izohlar nazorati</h2></div><button className="btn outline tiny" onClick={load} disabled={busy}><RefreshCw size={15}/> Yangilash</button></header>
    {error && <p className="error">{error}</p>}
    <div className="bey-admin-manage-grid">
      <div className="panel"><h3><Users size={19}/> Foydalanuvchilar</h3><div className="bey-admin-table-scroll"><table><thead><tr><th>Ism</th><th>Rol</th><th>Holat</th><th>Amal</th></tr></thead><tbody>{users.map(u=><tr key={u._id}>
        <td><strong>{u.name}</strong><small>{u.email}</small></td>
        <td>{admin && String(u._id)!==String(currentUser.id) ? <select disabled={busy} value={u.role} onChange={e=>patch(u,'role',e.target.value)}>{['USER','MODERATOR','ADMIN','SUPER_ADMIN'].map(v=><option key={v}>{v}</option>)}</select>:u.role}</td>
        <td><span className={u.status==='ACTIVE'?'bey-ok':'bey-warn'}>{u.status}</span></td>
        <td><button disabled={busy || String(u._id)===String(currentUser.id) || (!admin && ['ADMIN','SUPER_ADMIN'].includes(u.role))} onClick={()=>patch(u,'status',u.status==='ACTIVE'?'SUSPENDED':'ACTIVE')}>{u.status==='ACTIVE'?'Cheklash':'Faollashtirish'}</button></td>
      </tr>)}</tbody></table></div></div>
      <div className="panel"><h3><MessageSquare size={19}/> Kommentariya moderatsiyasi</h3>
        <div className="bey-admin-comment-scroll">{comments.length?comments.map(c=><div key={c.id} className="bey-admin-comment"><strong>{c.author?.name || 'Foydalanuvchi'}</strong><small>{c.movie?.title || 'Kino o‘chirilgan'}</small><p>{c.body}</p><button disabled={busy} onClick={()=>remove(c)}><Trash2 size={14}/> O‘chirish</button></div>):<p className="muted">Kommentariyalar yo‘q</p>}</div>
      </div>
    </div>
  </section>
}
