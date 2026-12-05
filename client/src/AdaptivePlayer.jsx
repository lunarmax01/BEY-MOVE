import React,{useEffect,useRef,useState} from 'react';
import Hls from 'hls.js';
import {Settings2,Wifi} from 'lucide-react';
import './AdaptivePlayer.css';

export default function AdaptivePlayer({src,hlsSrc}) {
 const videoRef=useRef(null),hlsRef=useRef(null);
 const [levels,setLevels]=useState([]),[quality,setQuality]=useState('-1'),[menu,setMenu]=useState(false),[error,setError]=useState('');
 useEffect(()=>{
  const video=videoRef.current;
  if(!video)return;
  setLevels([]);setQuality('-1');setError('');setMenu(false);
  if(hlsSrc && Hls.isSupported()) {
   const hls=new Hls({enableWorker:true,lowLatencyMode:false});hlsRef.current=hls;
   hls.on(Hls.Events.MANIFEST_PARSED,(_evt,data)=>{setLevels((data.levels||hls.levels).map((l,index)=>({index,height:l.height,label:`${l.height}p`})));video.play().catch(()=>{})});
   hls.on(Hls.Events.ERROR,(_evt,data)=>{if(data.fatal){setError('Video oqimida xatolik. Asosiy MP4 faylga o‘tilmoqda.');hls.destroy();hlsRef.current=null;video.src=src;video.play().catch(()=>{});}});
   hls.loadSource(hlsSrc);hls.attachMedia(video);
   return ()=>{hls.destroy();hlsRef.current=null;video.removeAttribute('src');video.load()};
  }
  if(hlsSrc && video.canPlayType('application/vnd.apple.mpegurl'))video.src=hlsSrc;
  else video.src=src;
  video.play().catch(()=>{});
  return ()=>{video.pause();video.removeAttribute('src');video.load()};
 },[src,hlsSrc]);
 function select(value){setQuality(value);if(hlsRef.current)hlsRef.current.currentLevel=Number(value);setMenu(false)}
 return <div className="bey-adaptive-player">
  <video ref={videoRef} controls playsInline controlsList="nodownload noremoteplayback" disablePictureInPicture disableRemotePlayback onContextMenu={e=>e.preventDefault()}/>
  {hlsSrc&&<div className="bey-player-tools"><button type="button" onClick={()=>setMenu(v=>!v)} aria-expanded={menu} aria-label="Video sifati"><Settings2 size={19}/> {quality==='-1'?'Auto':levels.find(l=>String(l.index)===quality)?.label||'Sifat'}</button>
   {menu&&<div className="bey-quality-menu"><strong>Качество · Video sifati</strong><button type="button" aria-pressed={quality==='-1'} onClick={()=>select('-1')}><Wifi size={15}/> Avtomatik {quality==='-1'?'✓':''}</button>{levels.slice().reverse().map(l=><button type="button" key={l.index} aria-pressed={quality===String(l.index)} onClick={()=>select(String(l.index))}>{l.label} {quality===String(l.index)?'✓':''}</button>)}{levels.length===0&&<small>Ushbu qurilma avtomatik sifatni qo‘llaydi.</small>}</div>}
  </div>}
  {error&&<p role="status" className="bey-player-error">{error}</p>}
 </div>;
}
