import {AutoProcessor,ClapAudioModelWithProjection,env} from '@huggingface/transformers';
import {CLAP_REPO,CLAP_REVISION,CLAP_MODEL,packVector,type AudioWindow,type SemanticProfile} from './semanticAudio';
type Job={id:number;windows:AudioWindow[]};
const endpoint=self as unknown as {onmessage:((event:MessageEvent<Job>)=>void)|null;postMessage:(data:unknown)=>void};
let active=0,model:Promise<{processor:Awaited<ReturnType<typeof AutoProcessor.from_pretrained>>;audioModel:Awaited<ReturnType<typeof ClapAudioModelWithProjection.from_pretrained>>}>|undefined;
const progress=(message:string)=>endpoint.postMessage({id:active,type:'progress',message});
function load(){
 if(!model){env.allowLocalModels=false;env.useBrowserCache=true;env.backends.onnx.wasm!.numThreads=1;
  progress('Loading CLAP audio model (first run downloads approx. 34 MB weights and runtime)…');
  const onProgress=(event:{status:string;progress?:number;file?:string})=>{if(event.status==='progress'&&Number.isFinite(event.progress))progress('CLAP download · '+(event.file??'weights')+' '+Math.round(event.progress!)+'%')};
  model=Promise.all([AutoProcessor.from_pretrained(CLAP_REPO,{revision:CLAP_REVISION,progress_callback:onProgress}),ClapAudioModelWithProjection.from_pretrained(CLAP_REPO,{revision:CLAP_REVISION,dtype:'q8',device:'wasm',progress_callback:onProgress})]).then(([processor,audioModel])=>({processor,audioModel})).catch(e=>{model=undefined;throw e;});
 }
 return model;
}
endpoint.onmessage=async({data:{id,windows}})=>{
 active=id;
 try{
  if(!windows.length||windows.length>8)throw new Error('No usable audio windows.');
  const {processor,audioModel}=await load(),result:SemanticProfile={model:CLAP_MODEL,windows:[]};
  const cache=new Map<number,string>();
  for(let i=0;i<windows.length;i++){
   const win=windows[i];progress('CLAP analysing excerpt '+(i+1)+'/'+windows.length+'…');
   let vector=cache.get(win.start);
   if(!vector){const inputs=await processor(win.samples),output=await audioModel(inputs);const data=output.audio_embeds?.data as Float32Array|undefined;
    if(!data)throw new Error('CLAP did not return an audio embedding.');vector=packVector(data);cache.set(win.start,vector);}
   result.windows.push({start:win.start,purpose:win.purpose,vector});
  }
  endpoint.postMessage({id,type:'result',profile:result});
 }catch(error){endpoint.postMessage({id,type:'error',message:error instanceof Error?error.message:String(error)});}
};
