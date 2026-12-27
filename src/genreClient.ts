import {chooseExcerptStarts} from './analysisEvidence';
import type {MusicTags} from './genreInference';
/** Extract bounded 10s mono excerpts at CLAP's 48kHz without retaining the decoded track. */
export function extractGenreExcerpts(audio:AudioBuffer):Float32Array[]{
  const sr=audio.sampleRate;
  const channels=Array.from({length:audio.numberOfChannels},(_,i)=>audio.getChannelData(i));
  const levels:number[]=[];
  for(let second=0;second<Math.ceil(audio.duration);second++){
    let power=0,count=0;
    const start=second*sr,end=Math.min(audio.length,start+sr);
    for(let i=start;i<end;i+=64)for(const ch of channels){power+=ch[i]**2;count++;}
    levels.push(Math.sqrt(power/Math.max(1,count)));
  }
  const samplesPerExcerpt=Math.min(Math.round(audio.duration*48000),480000);
  return chooseExcerptStarts(levels,audio.duration).map(time=>{
    const start=Math.min(Math.max(0,audio.length-Math.ceil(samplesPerExcerpt*sr/48000)),Math.round(time*sr));
    const samples=new Float32Array(samplesPerExcerpt);
    for(let i=0;i<samples.length;i++){
      const index=start+i*sr/48000,whole=Math.floor(index),fraction=index-whole;
      for(const ch of channels){const a=ch[whole]??0,b=ch[whole+1]??a;samples[i]+=(a+(b-a)*fraction)/channels.length;}
    }
    return samples;
  });
}
let engine:Worker|undefined, id=0;
let queue:Promise<unknown>=Promise.resolve();
function run(excerpts:Float32Array[],progress:(message:string)=>void,isActive:()=>boolean,partial:(tags:MusicTags)=>void):Promise<MusicTags>{
  if(!isActive())return Promise.reject(new Error('Track changed'));
  if(!excerpts.length)return Promise.resolve({genre:'Unclear',style:'Unclear',mood:'Not analysed',candidates:[],note:'No active audio excerpts.',stage:'complete'});
  return new Promise((resolve,reject)=>{
    const current=++id;
    let latest:MusicTags|undefined;
    let done=false;
    let inactivity:ReturnType<typeof setTimeout>;
    let total:ReturnType<typeof setTimeout>;
    let cancelCheck:ReturnType<typeof setInterval>;
    let instance:Worker;
    function cleanup(){clearTimeout(inactivity);clearTimeout(total);clearInterval(cancelCheck);instance.removeEventListener('message',onMessage);instance.removeEventListener('error',onError);instance.removeEventListener('messageerror',onError);}
    function fail(message:string){
      if(done)return;done=true;cleanup();
      instance.terminate();if(engine===instance)engine=undefined;
      if(latest&&latest.genre!=='Unclear'&&isActive())resolve({...latest,note:'Partial analysis: '+message});
      else reject(new Error(message));
    }
    function arm(){clearTimeout(inactivity);inactivity=setTimeout(()=>fail('The model stopped responding. Retry on a desktop browser or confirm styles manually.'),180000);}
    function onError(event:Event){fail(event instanceof ErrorEvent&&event.message?event.message:'Local model worker failed to load or was stopped by the browser.');}
    function onMessage(event:MessageEvent){
      const data=event.data;if(data.id!==current||done)return;arm();
      if(data.type==='progress')progress(data.message);
      if(data.type==='partial'){latest=data.tags;partial(data.tags);}
      if(data.type==='result'){done=true;cleanup();resolve(data.tags);}
      if(data.type==='error')fail(data.message||'Local genre model failed.');
    }
    try{instance=engine??=new Worker(new URL('./genreWorker.ts',import.meta.url),{type:'module'});}
    catch(e){reject(e);return;}
    instance.addEventListener('message',onMessage);instance.addEventListener('error',onError);instance.addEventListener('messageerror',onError);
    arm();total=setTimeout(()=>fail('Local model exceeded time limit. Retry on a desktop browser or confirm styles manually.'),600000);
    cancelCheck=setInterval(()=>{if(!isActive())fail('Track changed');},1000);
    // Copies are small (<6 MB for three excerpts); do not detach the cached audio sample arrays.
    instance.postMessage({id:current,excerpts});
  });
}
export async function classifyMusic(file:File,progress:(message:string)=>void=()=>{},isActive:()=>boolean=()=>true,partial:(tags:MusicTags)=>void=()=>{},prepared?:Float32Array[]):Promise<MusicTags>{
  progress('Preparing local genre analysis…');
  let excerpts=prepared;
  if(!excerpts){
    const context=new OfflineAudioContext(1,1,48000);
    excerpts=extractGenreExcerpts(await context.decodeAudioData(await file.arrayBuffer()));
  }
  if(!isActive())throw new Error('Track changed');
  const ready=excerpts;
  const task=queue.catch(()=>{}).then(()=>run(ready,progress,isActive,partial));
  queue=task.catch(()=>{});
  return task;
}
