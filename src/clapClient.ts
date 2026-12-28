import {validSemantic,type AudioWindow,type SemanticProfile} from './semanticAudio';
let worker:Worker|undefined,id=0,queue:Promise<unknown>=Promise.resolve();
function run(windows:AudioWindow[],progress:(text:string)=>void,signal?:AbortSignal):Promise<SemanticProfile>{
 if(signal?.aborted)return Promise.reject(new Error('Analysis stopped.'));
 if(!windows.length)return Promise.reject(new Error('No audible 10-second excerpts.'));
 return new Promise((resolve,reject)=>{
  try{worker??=new Worker(new URL('./clapWorker.ts',import.meta.url),{type:'module'});}catch(e){reject(e);return}
  const engine=worker,job=++id;
  const cleanup=()=>{clearTimeout(timer);engine.removeEventListener('message',onMessage);engine.removeEventListener('error',onError);signal?.removeEventListener('abort',onAbort)};
  const fail=(message:string,terminate=false)=>{cleanup();if(terminate){engine.terminate();if(worker===engine)worker=undefined;}reject(new Error(message));};
  const onAbort=()=>fail('Analysis stopped.',true);
  const onError=(e:ErrorEvent)=>fail(e.message||'CLAP worker could not start.',true);
  const onMessage=(e:MessageEvent)=>{const data=e.data;if(data.id!==job)return;if(data.type==='progress')progress(data.message);
   if(data.type==='error')fail(data.message);else if(data.type==='result'){if(!validSemantic(data.profile)){fail('Invalid CLAP response.',true);return;}cleanup();resolve(data.profile);}
  };
  const timer=setTimeout(()=>fail('Model download / analysis timed out. Check your internet connection and retry.',true),8*60*1000);
  engine.addEventListener('message',onMessage);engine.addEventListener('error',onError);signal?.addEventListener('abort',onAbort,{once:true});
  try{engine.postMessage({id:job,windows},windows.map(w=>w.samples.buffer as ArrayBuffer));}catch(e){fail(e instanceof Error?e.message:String(e),true);}
 });
}
export function assessSemantic(windows:AudioWindow[],progress:(text:string)=>void,signal?:AbortSignal){const task=queue.catch(()=>{}).then(()=>run(windows,progress,signal));queue=task.catch(()=>{});return task;}
export async function diagnoseClap(progress:(text:string)=>void,signal?:AbortSignal){
 // A deterministic, non-musical test signal. Never retained or used for catalogue rankings.
 const samples=new Float32Array(480000);let seed=1234567;for(let i=0;i<samples.length;i++){seed=(Math.imul(seed,1664525)+1013904223)|0;samples[i]=(seed/2147483648)*.04;}
 return assessSemantic([{start:0,purpose:'track',samples}],progress,signal);
}
