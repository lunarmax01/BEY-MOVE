import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Play, Plus, Trash2, ArrowUp, ArrowDown, Save, Film } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import './HomeSlider.css';

const api = axios.create({ baseURL: '/api', withCredentials: true });
const isAdultMovie = m => m.ageRestricted || m.category === 'kattalar';
export const SLIDER_STYLES = [['fade','Fade'],['slideLeft','Slide Left'],['slideRight','Slide Right'],['zoomIn','Zoom In'],['zoomOut','Zoom Out'],['blur','Blur Reveal'],['flip','Flip 3D'],['coverflow','Coverflow'],['cube','Cube 3D'],['cards','Cards'],['parallax','Parallax'],['vertical','Vertical']];
const sliderMotion = {
 fade: [{opacity:0},{opacity:1},{opacity:0}], slideLeft:[{opacity:0,x:110},{opacity:1,x:0},{opacity:0,x:-110}],slideRight:[{opacity:0,x:-110},{opacity:1,x:0},{opacity:0,x:110}],
 zoomIn:[{opacity:0,scale:1.12},{opacity:1,scale:1},{opacity:0,scale:.96}],zoomOut:[{opacity:0,scale:.88},{opacity:1,scale:1},{opacity:0,scale:1.08}],
 blur:[{opacity:0,filter:'blur(22px)'},{opacity:1,filter:'blur(0px)'},{opacity:0,filter:'blur(12px)'}],
 flip:[{opacity:0,rotateY:65},{opacity:1,rotateY:0},{opacity:0,rotateY:-65}],coverflow:[{opacity:0,rotateY:30,x:160,scale:.86},{opacity:1,rotateY:0,x:0,scale:1},{opacity:0,rotateY:-30,x:-160,scale:.86}],
 cube:[{opacity:0,rotateY:90,x:120},{opacity:1,rotateY:0,x:0},{opacity:0,rotateY:-90,x:-120}],
 cards:[{opacity:0,y:90,scale:.88,rotateZ:5},{opacity:1,y:0,scale:1,rotateZ:0},{opacity:0,y:-60,scale:.9,rotateZ:-5}],
 parallax:[{opacity:0,x:220,scale:1.09},{opacity:1,x:0,scale:1},{opacity:0,x:-220,scale:1.05}],
 vertical:[{opacity:0,y:120},{opacity:1,y:0},{opacity:0,y:-120}]
};

export function HomeSlider({ fallback = null }) {
    const [movies, setMovies] = useState([]);
    const [active, setActive] = useState(0);
    const [paused, setPaused] = useState(false);
    const [loaded, setLoaded] = useState(false);
    const [settings,setSettings]=useState({style:'fade',intervalSeconds:6,durationSeconds:.6,autoplay:true});

    useEffect(() => {
        let valid = true;
        api.get('/movies/home-slider')
            .then(({ data }) => { if (valid) {setMovies(data.movies || []);setSettings({style:data.style||'fade',intervalSeconds:data.intervalSeconds??6,durationSeconds:data.durationSeconds??.6,autoplay:data.autoplay!==false});} })
            .catch(() => { if (valid) setMovies([]); })
            .finally(() => { if (valid) setLoaded(true); });
        return () => { valid = false; };
    }, []);

    useEffect(() => {
        if (paused || !settings.autoplay || movies.length < 2) return undefined;
        const timer = window.setInterval(() => setActive(i => (i + 1) % movies.length), settings.intervalSeconds * 1000);
        return () => window.clearInterval(timer);
    }, [movies.length, paused, settings.intervalSeconds, settings.autoplay]);

    const go = step => setActive(i => (i + step + movies.length) % movies.length);
    if (!loaded) return <section className="bey-slider-loading">Kinolar yuklanmoqda...</section>;
    if (!movies.length) return fallback;
    const movie = movies[active] || movies[0];
    const art = movie.banner || movie.poster;

    return <section className="bey-slider" aria-roledescription="carousel" aria-label="Tanlangan kinolar"
        onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setPaused(false); }}>
        <AnimatePresence mode="wait" initial={false}>
            <motion.div key={movie._id} className="bey-slider-slide" initial={(sliderMotion[settings.style]||sliderMotion.fade)[0]} animate={(sliderMotion[settings.style]||sliderMotion.fade)[1]} exit={(sliderMotion[settings.style]||sliderMotion.fade)[2]} transition={{ duration: settings.durationSeconds, ease:'easeInOut' }}>
                {art && <img className="bey-slider-image" src={art} alt="" loading={active === 0 ? 'eager' : 'lazy'} />}
                <div className="bey-slider-shade" />
                <div className="bey-slider-inner">
                    <span className="bey-slider-kicker">BEY MOVI · TANLANGAN KINOLAR</span>
                    <h1>{movie.title}</h1>
                    <p className="bey-slider-metadata">{[movie.year, movie.genre, movie.premium ? 'PREMIUM' : null].filter(Boolean).join('  ·  ')}</p>
                    <p className="bey-slider-description">{movie.description || 'Kino haqida batafsil ma’lumot va tomosha qilish uchun o‘ting.'}</p>
                    <Link to={'/movie/' + movie.slug} className="btn red"><Play size={18} fill="currentColor" /> Tomosha qilish</Link>
                </div>
            </motion.div>
        </AnimatePresence>
        {movies.length > 1 && <>
            <button type="button" className="bey-slider-arrow bey-slider-prev" onClick={() => go(-1)} aria-label="Oldingi kino"><ChevronLeft /></button>
            <button type="button" className="bey-slider-arrow bey-slider-next" onClick={() => go(1)} aria-label="Keyingi kino"><ChevronRight /></button>
            <div className="bey-slider-dots" role="group" aria-label="Slaydni tanlash">
                {movies.map((m, i) => <button key={m._id} type="button" aria-label={`${i + 1}-slayd: ${m.title}`} aria-current={i === active ? 'true' : undefined} className={i === active ? 'active' : ''} onClick={() => setActive(i)} />)}
            </div>
        </>}
    </section>;
}

export function SliderManager({ api: adminApi = api }) {
    const [available, setAvailable] = useState([]);
    const [selected, setSelected] = useState([]);
    const [original, setOriginal] = useState([]);
    const [choice, setChoice] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [style,setStyle]=useState('fade'),[intervalSeconds,setIntervalSeconds]=useState(6),[durationSeconds,setDurationSeconds]=useState(.6),[autoplay,setAutoplay]=useState(true);
    const [settingsOriginal,setSettingsOriginal]=useState('');

    async function load() {
        setLoading(true); setError('');
        try {
            const { data } = await adminApi.get('/admin/home-slider');
            setAvailable(data.availableMovies || []);
            setSelected(data.movieIds || []);
            setOriginal(data.movieIds || []);setStyle(data.style||'fade');setIntervalSeconds(data.intervalSeconds??6);setDurationSeconds(data.durationSeconds??.6);setAutoplay(data.autoplay!==false);setSettingsOriginal(JSON.stringify([data.style||'fade',data.intervalSeconds??6,data.durationSeconds??.6,data.autoplay!==false]));
        } catch (err) { setError(err.response?.data?.error || 'Slider sozlamalari yuklanmadi'); }
        finally { setLoading(false); }
    }
    useEffect(() => { load(); }, []);

    function add() {
        if (!choice || selected.includes(choice)) return;
        if (selected.length >= 7) { toast.error('Sliderga maksimal 7 ta kino qo‘shiladi'); return; }
        setSelected(current => [...current, choice]); setChoice('');
    }
    function remove(id) { setSelected(current => current.filter(x => x !== id)); }
    function move(index, offset) {
        const target = index + offset;
        if (target < 0 || target >= selected.length) return;
        setSelected(current => { const next = [...current];[next[index], next[target]] = [next[target], next[index]]; return next; });
    }
    async function save() {
        setSaving(true); setError('');
        try {
            const { data } = await adminApi.put('/admin/home-slider', { movieIds: selected, style, intervalSeconds, durationSeconds, autoplay });
            setSelected(data.movieIds); setOriginal(data.movieIds);setSettingsOriginal(JSON.stringify([style,intervalSeconds,durationSeconds,autoplay]));
            toast.success('Bosh sahifa slideri saqlandi');
        } catch (err) { setError(err.response?.data?.error || 'Slayderni saqlab bo‘lmadi'); }
        finally { setSaving(false); }
    }
    const byId = new Map(available.map(movie => [movie._id, movie]));
    const options = available.filter(movie => !selected.includes(movie._id) && !isAdultMovie(movie));
    const changed = JSON.stringify(selected) !== JSON.stringify(original) || JSON.stringify([style,intervalSeconds,durationSeconds,autoplay]) !== settingsOriginal;

    return <section className="panel bey-slider-manager" id="home-slider-manager">
        <div className="bey-slider-manager-heading">
            <div><span className="section-kicker">BEY MOVI STUDIO</span><h2>Bosh sahifa slideri</h2><p className="muted">Faqat nashr qilingan kinolardan 7 tagacha tanlang. Tepadan pastga ko‘rsatilgan tartibda chiqadi.</p></div>
            <strong className="bey-slider-count">{selected.length}/7</strong>
        </div>
        {loading ? <p className="muted">Yuklanmoqda...</p> : <>
            <div className="bey-slider-select-row">
                <select aria-label="Sliderga kino tanlash" value={choice} onChange={e => setChoice(e.target.value)}>
                    <option value="">Kino tanlang...</option>
                    {options.map(movie => <option value={movie._id} key={movie._id}>{movie.title} ({movie.year || '—'})</option>)}
                </select>
                <button type="button" className="btn red" disabled={!choice || selected.length >= 7} onClick={add}><Plus size={16} /> Qo‘shish</button>
            </div>
            {selected.length === 0 ? <p className="muted">Sliderda hali kino yo‘q. Bosh sahifada standart banner ko‘rsatiladi.</p> :
                <div className="bey-slider-items">{selected.map((id, index) => {
                    const movie = byId.get(id);
                    return <div className="bey-slider-item" key={id}>
                        {movie?.poster || movie?.banner ? <img src={movie.poster || movie.banner} alt="" /> : <Film size={25} />}
                        <div className="bey-slider-item-label"><strong>{movie?.title || 'Kino o‘chirilgan yoki nashrdan olingan'}</strong><small>{index + 1}-slayd · {movie?.category || 'Mavjud emas'}</small></div>
                        <button type="button" aria-label="Yuqoriga" title="Yuqoriga" disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp size={16} /></button>
                        <button type="button" aria-label="Pastga" title="Pastga" disabled={index === selected.length - 1} onClick={() => move(index, 1)}><ArrowDown size={16} /></button>
                        <button type="button" className="bey-slider-remove" aria-label="Olib tashlash" title="Olib tashlash" onClick={() => remove(id)}><Trash2 size={16} /></button>
                    </div>;
                })}</div>}
            <div className="bey-slider-options">
              <label className="field"><span>Slider animatsiyasi (12 xil)</span><select value={style} onChange={e=>setStyle(e.target.value)}>{SLIDER_STYLES.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
              <label className="field"><span>Almashish oralig‘i: {intervalSeconds} soniya</span><input type="range" min="2" max="30" value={intervalSeconds} onChange={e=>setIntervalSeconds(Number(e.target.value))}/></label>
              <label className="field"><span>Animatsiya davomiyligi: {durationSeconds} soniya</span><input type="range" min="0.2" max="2" step="0.1" value={durationSeconds} onChange={e=>setDurationSeconds(Number(e.target.value))}/></label>
              <label className="check"><input type="checkbox" checked={autoplay} onChange={e=>setAutoplay(e.target.checked)}/> Avtomatik aylanish</label>
            </div>
            {error && <div className="error">{error}</div>}
            <button type="button" className="btn red" disabled={saving || !changed} onClick={save}><Save size={17} />{saving ? 'Saqlanmoqda...' : 'Slayderni saqlash'}</button>
        </>}
    </section>;
}
