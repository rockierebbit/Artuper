import {packVector,CLAP_MODEL,validSemantic,type AudioWindow} from './semanticAudio';
import type {AcousticProfile,AcousticReference} from './acousticMatch';
import {rankContextualLabels} from './contextualVibe';
export const modelFiles={'Discogs Label':'discogs-effnet/discogs_label_embeddings-effnet-bs64-1.onnx',MAEST:'maest/discogs-maest-10s-pw-2.onnx'};
type Engine=keyof typeof modelFiles;
export type Extras=Partial<Record<Engine,string>>;
export const files=new Map<Engine,File>();
export function complete(p:AcousticProfile){return [...files.keys()].every(k=>!!p.localV1?.[k])}
let worker:Worker|undefined;
let counter=0;
export function extra(windows:AudioWindow[],signal?:AbortSignal):Promise<Extras>{
 const clips=windows.filter(w=>w.purpose==='track');
 if(!files.size||!clips.length)return Promise.resolve({});
 const samples=clips[Math.floor(clips.length/2)].samples.slice();
 const w=worker??=new Worker(new URL('./labelWorker.ts',import.meta.url),{type:'module'});
 const id=++counter;
 return new Promise((ok,fail)=>{
   const stop=()=>{w.terminate();worker=undefined;cleanup();fail(Error('Local model stopped or timed out.'))};
   const timer=setTimeout(stop,480000);
   const cleanup=()=>{clearTimeout(timer);signal?.removeEventListener('abort',stop);w.removeEventListener('message',receive);w.removeEventListener('error',stop)};
   function receive(e:MessageEvent){if(e.data.id!==id)return;cleanup();if(e.data.error)return fail(Error(e.data.error));try{
    const out:Extras={};for(const [key,data] of e.data.results as [Engine,Float32Array][]){const v=new Float32Array(512);v.set(data);out[key]=packVector(v)}ok(out)
   }catch(err){fail(err)}}
   if(signal?.aborted)return stop();
   signal?.addEventListener('abort',stop);w.addEventListener('message',receive);w.addEventListener('error',stop);
   w.postMessage({id,files,samples},[samples.buffer]);
 });
}
export function compareModels(p:AcousticProfile|undefined,pool:AcousticReference[],recent:boolean){
 const now=Date.now();
 // Reuse the same 512-byte vector scoring routine separately for each model.
 // Never mix coordinates across encoders or persist the temporary adapter.
 const lists=(['CLAP','Discogs Label','MAEST'] as const).flatMap(name=>{
  const adapt=(x:AcousticProfile)=>name==='CLAP'?x:{...x,semantic:{model:CLAP_MODEL,windows:[{start:0,purpose:'track' as const,vector:x.localV1?.[name]??''}]}};
  if(!p||!validSemantic(adapt(p).semantic))return [];
  const rows=rankContextualLabels(adapt(p),pool.map(r=>({...r,profile:adapt(r.profile)})),now,recent).filter(r=>r.rank!==null);
  return rows.length?[{name,rows}]:[];
 });
 const labels=[...new Set(lists.flatMap(l=>l.rows.map(r=>r.label)))];
 return labels.map(label=>{
   const votes=lists.flatMap(l=>{const row=l.rows.find(r=>r.label===label);return row?[{name:l.name,row}]:[]});
   const score=votes.reduce((n,v)=>n+1/(3+v.row.rank!),0);
   return {...votes[0].row,score,votes};
 }).sort((a,b)=>b.score-a.score).map((r,i)=>({...r,rank:i+1}));
}
