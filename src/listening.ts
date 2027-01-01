import {trackFingerprint} from './trackIdentity';
import type {PitchCampaign,PitchTrack} from './labelPitch';

export type Notes={
  styles:string[]; evidence:string; caveat:string;
  pitch:string; start:number; reason:string;
};
export type ListeningResult={
  report:Notes; model:'openai/gpt-6.3-astra'|'imported'; cost:number|null;
  fingerprint:string; duration:number;
};
const v='artuper.listening.v1.';
const titleKey=(s:string)=>s.toLowerCase().trim().replace(/\s+/g,' ');
export const timecode=(n:number)=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
export const fileLimit=18*1024*1024;

export function isListeningResult(r:ListeningResult):boolean{
  const a=r?.report;
  return !!a && ['openai/gpt-6.3-astra','imported'].includes(r.model) &&
    /^[a-f0-9]{64}$/.test(r.fingerprint) && (r.cost===null||Number.isFinite(r.cost)&&Number(r.cost)>=0) &&
    Number.isInteger(r.duration)&&r.duration>=20&&r.duration<=600&&
    Number.isInteger(a.start)&&a.start>=0&&a.start+20<=r.duration&&
    Array.isArray(a.styles)&&a.styles.length>=1&&a.styles.length<=3&&
    a.styles.every(s=>typeof s==='string'&&/^[a-zA-Z0-9 &-]{2,45}$/.test(s)&&!!s.trim())&&
    [a.evidence,a.caveat,a.pitch,a.reason].every(x=>typeof x==='string'&&!!x.trim()&&x.length<=600&&!/https?:|www\.|sk-or-|[\u0000-\u001f]/i.test(x))&&a.pitch.length<=320;
}
export function lookupResult(hash:string):ListeningResult|null{
  try{
    const r=JSON.parse(localStorage.getItem(v+hash)||'null');
    return isListeningResult(r)&&r.fingerprint===hash?r:null;
  }catch{return null;}
}
export function remember(r:ListeningResult){
  if(!isListeningResult(r))throw Error('Invalid report.');
  localStorage.setItem(v+r.fingerprint,JSON.stringify(r));
}
export function parseNotes(raw:string,c:PitchCampaign){
  const data=JSON.parse(raw);
  if(data?.format!=='artuper-listening-v1'||!c.artist.trim()||typeof data.artist!=='string'||
    titleKey(c.artist)!==titleKey(data.artist)||!Array.isArray(data.tracks)||!data.tracks.length||data.tracks.length>100)throw Error();
  const used=new Set<number>(),files=new Set<string>();
  return data.tracks.map((t:{title:string;fingerprint:string;duration:number;report:Notes})=>{
    const candidates=c.tracks.filter(x=>titleKey(x.title)===titleKey(t.title));
    const i=c.tracks.indexOf(candidates[0]);
    const item:ListeningResult={model:'imported',cost:null,report:t.report,duration:t.duration,fingerprint:t.fingerprint};
    if(candidates.length!==1||!t.title.trim()||used.has(i)||files.has(t.fingerprint)||!isListeningResult(item))throw Error();
    used.add(i);files.add(t.fingerprint);
    return {i,item};
  }) as {i:number;item:ListeningResult}[];
}

// Remove common ID3 tags (including cover art) locally. Never send a filename or a campaign field.
export async function prepareDemo(file:File){
  if(!/\.mp3$/i.test(file.name)||file.size<1024||file.size>fileLimit)throw Error('Choose an MP3 up to 18 MiB.');
  const head=new Uint8Array(await file.slice(0,10).arrayBuffer());
  let offset=0,end=file.size;
  if(head[0]===73&&head[1]===68&&head[2]===51){
    if(head.slice(6).some(b=>b>=128))throw Error('Invalid MP3 tags.');
    offset=10+head.slice(6).reduce((n,b)=>n*128+b,0)+(head[3]===4&&(head[5]&16)?10:0);
  }
  if(await file.slice(-128,-125).text()==='TAG')end-=128;
  const audio=file.slice(offset,end,'audio/mpeg');
  const [a,b]=new Uint8Array(await audio.slice(0,2).arrayBuffer());
  if(audio.size<1024||a!==255||(b&0xe6)!==0xe2)throw Error('Invalid MP3 frame. Try another export.');
  const fingerprint=await trackFingerprint(file);
  if(!fingerprint)throw Error('Unable to verify this file.');
  return {audio,fingerprint};
}

export function prepareImport(raw:string,c:PitchCampaign){
  const first=c.tracks[0];
  const empty=!c.artist&&!c.bio&&!c.playlist&&c.tracks.length===1&&!first.title&&!first.style&&
    !first.bpm&&!first.link&&!first.story&&!first.acoustic&&!first.radarClips?.length;
  if(!empty)return {campaign:c,items:parseNotes(raw,c)};
  const data=JSON.parse(raw);
  if(data?.format!=='artuper-listening-v1'||!Array.isArray(data.tracks)||data.tracks.length>10||
    typeof data.artist!=='string'||data.artist.length>100)throw Error();
  const tracks:PitchTrack[]=data.tracks.map((t:{title:string})=>{
    if(typeof t.title!=='string'||t.title.length>140)throw Error();
    return {title:t.title,style:'',confirmed:false};
  });
  const campaign={...c,unreleased:false,artist:data.artist,tracks};
  return {campaign,items:parseNotes(raw,campaign)};
}

// A title reference is for reading the previous review only. Never reuse it
// for billing or matching a new file, which always requires a content hash.
function referenceKey(artist:string,title:string){
  return v+'last.'+JSON.stringify([titleKey(artist),titleKey(title)]);
}
export function linkReview(artist:string,title:string,hash:string){
  if(artist.trim()&&title.trim()&&lookupResult(hash)?.model==='openai/gpt-6.3-astra')
    localStorage.setItem(referenceKey(artist,title),hash);
}
export function previousReview(artist:string,title:string){
  try{
    const hash=localStorage.getItem(referenceKey(artist,title));
    if(!hash||!/^[a-f0-9]{64}$/.test(hash))return null;
    const r=lookupResult(hash);
    return r?.model==='openai/gpt-6.3-astra'?r:null;
  }catch{return null;}
}

export type Account={connected:boolean;remaining?:number|null};
export function balanceAfter(before:Account,after:Account,cost:number|null):Account{
  // OpenRouter can still serve the pre-request amount immediately after a paid call.
  if(after.connected&&before.remaining!=null&&after.remaining!=null&&after.remaining>=before.remaining&&cost!==0)
    return {connected:true};
  return after;
}
