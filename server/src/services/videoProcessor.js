// BEY MOVI V6: sequential on-server transcoding. Requires ffmpeg + ffprobe in PATH.
// Jobs run outside request handling. A dedicated worker + durable queue is recommended for production.
import { spawn } from 'node:child_process';
import { mkdir, writeFile, rename, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import Movie from '../models/Movie.js';

const uploadRoot = path.resolve(process.cwd(), process.env.UPLOAD_DIR || './uploads');
const targets = [{name:'144p',height:144,rate:'170k',bandwidth:220000},{name:'240p',height:240,rate:'350k',bandwidth:450000},{name:'360p',height:360,rate:'750k',bandwidth:980000},{name:'480p',height:480,rate:'1300k',bandwidth:1550000},{name:'720p',height:720,rate:'2600k',bandwidth:3100000},{name:'1080p',height:1080,rate:'4800k',bandwidth:5600000},{name:'4K',height:2160,rate:'14000k',bandwidth:16500000}];
const queue = [];
let working = false;
function execute(command,args) {
 return new Promise((resolve,reject)=>{
  const proc=spawn(command,args,{windowsHide:true,stdio:['ignore','ignore','pipe']});
  let stderr='';
  proc.stderr.on('data',data=>{stderr=(stderr+data.toString()).slice(-2500)});
  proc.on('error',reject);
  proc.on('close',code=>code===0?resolve(stderr):reject(new Error(`${command}: exit ${code}; ${stderr.slice(-800)}`)));
 });
}
export function scheduleVideo(movieId) {
 const id=String(movieId);
 if(!queue.includes(id)) queue.push(id);
 void drain();
}
async function drain(){
 if(working)return;
 working=true;
 try{while(queue.length){const id=queue.shift();try{await generate(id)}catch(e){console.error('Video processing:',id,e.message);await Movie.updateOne({_id:id},{$set:{'processing.status':'FAILED','processing.error':String(e.message).slice(0,250)}}).catch(()=>{})}}}finally{working=false}
}
async function generate(id){
 const movie=await Movie.findById(id).select('+videoPath +downloadOptions.videoPath');
 if(!movie?.videoPath || movie.category==='serial')return;
 const input=path.resolve(uploadRoot,movie.videoPath);
 if(!input.startsWith(uploadRoot+path.sep))throw new Error('Invalid video path');
 await stat(input);
 await Movie.updateOne({_id:id},{$set:{'processing.status':'PROCESSING','processing.error':'','processing.qualities':[]}});
 const ffprobe=process.env.FFPROBE_BIN||'ffprobe',ffmpeg=process.env.FFMPEG_BIN||'ffmpeg';
 // ffprobe writes JSON to stdout, unlike ffmpeg
 const probe=await new Promise((resolve,reject)=>{const child=spawn(ffprobe,['-v','error','-select_streams','v:0','-show_entries','stream=width,height','-of','json',input],{windowsHide:true});let s='';child.stdout.on('data',d=>s+=d);child.on('error',reject);child.on('close',c=>c===0?resolve(s):reject(new Error('ffprobe failed')))});
 const stream=JSON.parse(probe).streams?.[0];
 const height=stream?.height;
 if(!Number.isInteger(height)||height<144)throw new Error('Video resolution not supported');
 const renditions=targets.filter(t=>t.height<=height);
 const destination=path.join(uploadRoot,'movie-media','processed',id);
 const staging=destination+'-tmp';
 await rm(staging,{recursive:true,force:true});await mkdir(staging,{recursive:true});
 const variants=[];
 try {
  for(const rendition of renditions){
   const variantDir=path.join(staging,rendition.name);await mkdir(variantDir,{recursive:true});
   const mp4=path.join(variantDir,'video.mp4');
   await execute(ffmpeg,['-hide_banner','-nostdin','-y','-i',input,'-map','0:v:0','-map','0:a:0?','-vf',`scale=-2:${rendition.height}:flags=lanczos`,'-c:v','libx264','-preset',process.env.VIDEO_PRESET||'veryfast','-pix_fmt','yuv420p','-b:v',rendition.rate,'-maxrate',rendition.rate,'-bufsize',String(parseInt(rendition.rate)*2)+'k','-force_key_frames','expr:gte(t,n_forced*4)','-c:a','aac','-b:a','96k','-movflags','+faststart',mp4]);
   await execute(ffmpeg,['-hide_banner','-nostdin','-y','-i',mp4,'-c','copy','-f','hls','-hls_time','4','-hls_playlist_type','vod','-hls_segment_filename',path.join(variantDir,'part_%05d.ts'),path.join(variantDir,'index.m3u8')]);
   variants.push(rendition);
   await Movie.updateOne({_id:id},{$set:{'processing.qualities':variants.map(v=>v.name)}});
  }
  const master='#EXTM3U\n#EXT-X-VERSION:3\n'+variants.map(v=>`#EXT-X-STREAM-INF:BANDWIDTH=${v.bandwidth},RESOLUTION=${Math.round(stream.width*v.height/height/2)*2}x${v.height}\n${v.name}/index.m3u8\n`).join('');
  await writeFile(path.join(staging,'master.m3u8'),master);
  await rm(destination,{recursive:true,force:true});await rename(staging,destination);
  const refreshed=await Movie.findById(id).select('+downloadOptions.videoPath');
  if (!refreshed)return;
  const options=variants.map(v=>({quality:v.name, price:refreshed.downloadPrices?.get(v.name)??0,videoPath:`movie-media/processed/${id}/${v.name}/video.mp4`}));
  refreshed.downloadOptions=options;
  refreshed.processing={status:'READY',qualities:variants.map(v=>v.name),error:''};
  await refreshed.save();
 } catch(e){await rm(staging,{recursive:true,force:true}).catch(()=>{});throw e}
}
export async function recoverVideoJobs(){
 const pending=await Movie.find({'processing.status':{$in:['QUEUED','PROCESSING']}}).select('_id').limit(100).lean();
 for(const row of pending)scheduleVideo(row._id);
}
