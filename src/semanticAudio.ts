import {chooseExcerptStarts} from './analysisEvidence';
/** The exact model/quantization must agree on both sides of any comparison. */
export const CLAP_REPO='Xenova/clap-htsat-unfused';
export const CLAP_REVISION='7fe18129b081a8cd2a0aba45e858b5b114c03a6b';
export const CLAP_MODEL=CLAP_REPO+'@'+CLAP_REVISION+'/q8-i8-v1';
export const CLAP_DIM=512;
export type SemanticWindow={start:number;purpose:'track'|'hook';vector:string};
export type SemanticProfile={model:string;windows:SemanticWindow[]};
export type AudioWindow={start:number;purpose:'track'|'hook';samples:Float32Array};
export function packVector(values:ArrayLike<number>):string{
 if(values.length!==CLAP_DIM||Array.from(values).some(v=>!Number.isFinite(v)))throw new Error('Invalid 512-dimensional embedding.');
 const peak=Math.max(...Array.from(values,Math.abs));if(peak<1e-12)throw new Error('Empty model embedding.');
 // Unit-free cosine is invariant to scaling. A signed byte per dimension keeps 200+ references local.
 return btoa(String.fromCharCode(...Array.from(values,v=>Math.round(127*v/peak)+128)));
}
const cache=new Map<string,Float32Array>();
export function unpackVector(value:string):Float32Array|null{
 if(typeof value!=='string'||value.length!==684)return null;const cached=cache.get(value);if(cached)return cached;
 try{const bytes=atob(value);if(bytes.length!==CLAP_DIM)return null;const arr=Float32Array.from(bytes,c=>c.charCodeAt(0)-128),norm=Math.hypot(...arr);if(!norm)return null;const normalized=arr.map(v=>v/norm);if(cache.size>=2048)cache.delete(cache.keys().next().value!);cache.set(value,normalized);return normalized;}catch{return null;}
}
export function validSemantic(p:unknown):p is SemanticProfile{
 if(!p||typeof p!=='object')return false;
 const s=p as SemanticProfile;
 return s.model===CLAP_MODEL&&Array.isArray(s.windows)&&s.windows.length>0&&s.windows.length<=8&&s.windows.some(w=>w?.purpose==='track')&&s.windows.every(w=>!!w&&Number.isFinite(w.start)&&w.start>=0&&['track','hook'].includes(w.purpose)&&unpackVector(w.vector)!==null);
}
export function cosineScore(a:string,b:string):number|null{
 const va=unpackVector(a),vb=unpackVector(b);if(!va||!vb)return null;
 let dot=0;for(let i=0;i<CLAP_DIM;i++)dot+=va[i]*vb[i];
 return Math.round(100*Math.max(0,Math.min(1,dot)));
}
const average=(v:number[])=>v.reduce((sum,n)=>sum+n,0)/Math.max(1,v.length);
const neighbors=(a:SemanticWindow[],b:SemanticWindow[])=>a.flatMap(x=>{const hits=b.flatMap(y=>{const v=cosineScore(x.vector,y.vector);return v===null?[]:[v]});return hits.length?[Math.max(...hits)]:[]});
export function semanticComparison(a:SemanticProfile|undefined,b:SemanticProfile|undefined){
 if(!validSemantic(a)||!validSemantic(b)||a.model!==b.model)return null;
 const x=a.windows.filter(w=>w.purpose==='track'),y=b.windows.filter(w=>w.purpose==='track');
 const forward=neighbors(x,y),back=neighbors(y,x);
 return forward.length&&back.length?Math.round(.5*average(forward)+.5*average(back)):null;
}
export function scoreSemanticHook(profile:SemanticProfile|undefined,start:number,ref:SemanticProfile|undefined){
 if(!validSemantic(profile)||!validSemantic(ref))return null;
 const hook=profile.windows.find(w=>w.purpose==='hook'&&Math.abs(w.start-start)<.01);
 if(!hook)return null;
 const list=ref.windows.filter(w=>w.purpose==='track').flatMap(w=>{const s=cosineScore(hook.vector,w.vector);return s===null?[]:[s]}).sort((a,b)=>b-a);
 return list.length?Math.round(average(list.slice(0,2))):null;
}
/** Prepare 48 kHz mono, bounded 10s windows. No URI/audio is sent to any model host. */
export function prepareSemanticWindows(audio:AudioBuffer,hookStarts:readonly number[]=[]):AudioWindow[]{
 const rate=audio.sampleRate,channels=Array.from({length:Math.min(2,audio.numberOfChannels)},(_,i)=>audio.getChannelData(i));
 const levels:number[]=[];
 for(let second=0;second<Math.ceil(audio.duration);second++){let power=0,count=0;for(let i=second*rate;i<Math.min(audio.length,(second+1)*rate);i+=64){for(const ch of channels){power+=(ch[i]??0)**2;count++;}}levels.push(Math.sqrt(power/Math.max(1,count)));}
 if(audio.duration<10||Math.max(0,...levels)<.001)return [];
 const toWindow=(start:number,purpose:AudioWindow['purpose']):AudioWindow=>{
  const n=480000,from=Math.max(0,Math.min(audio.length-Math.ceil(n*rate/48000),Math.round(start*rate))),samples=new Float32Array(n);
  for(let i=0;i<n;i++){const pos=from+i*rate/48000,k=Math.floor(pos),fraction=pos-k;for(const c of channels){const x=c[k]??0,y=c[k+1]??x;samples[i]+=(x+(y-x)*fraction)/channels.length;}}
  return {start,purpose,samples};
 };
 const starts=chooseExcerptStarts(levels,audio.duration);
 const windows=starts.map(s=>toWindow(s,'track'));
 for(const start of [...new Set(hookStarts)].filter(s=>Number.isFinite(s)&&s>=0&&s+20<=audio.duration).slice(0,3))windows.push(toWindow(start,'hook'));
 return windows;
}
