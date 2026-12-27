import {inferGenres,type Predictor,type MusicTags} from './genreInference';
type Request={id:number; excerpts:Float32Array[]};
const worker=self as unknown as {onmessage:((event:MessageEvent<Request>)=>void)|null;postMessage:(data:unknown)=>void};
let classifier:Promise<Predictor>|undefined;
worker.onmessage=async({data:{id,excerpts}})=>{
  const progress=(message:string)=>worker.postMessage({id,type:'progress',message});
  const partial=(tags:MusicTags)=>worker.postMessage({id,type:'partial',tags});
  try{
    if(!classifier){
      progress('Loading local genre model (first download may take several minutes)…');
      // Keep user audio on the device. Only the pinned inference library and model weights are downloaded.
      const moduleUrl='https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1';
      classifier=import(/* @vite-ignore */ moduleUrl).then(async({pipeline,env})=>{
        env.allowLocalModels=false;
        env.useBrowserCache=true;
        // A single WASM thread avoids SharedArrayBuffer/cross-origin isolation requirements.
        env.backends.onnx.wasm.numThreads=1;
        return pipeline('zero-shot-audio-classification','Xenova/clap-htsat-unfused',{
          device:'wasm',dtype:'q8',revision:'c28f2883575e590e04d3146ff0713c2448d691ba',
          progress_callback:(event:{status:string;progress?:number;file?:string})=>{
            if(event.status==='progress'&&Number.isFinite(event.progress))progress('Downloading local genre model · '+(event.file??'weights')+' '+Math.round(event.progress!)+'%');
            else if(event.status==='done')progress('Preparing local model…');
          }
        }) as Promise<Predictor>;
      }).catch(e=>{classifier=undefined;throw e;});
    }
    const predict=await classifier;
    const tags=await inferGenres(excerpts,predict,progress,partial);
    worker.postMessage({id,type:'result',tags});
  }catch(error){
    classifier=undefined;
    worker.postMessage({id,type:'error',message:error instanceof Error?error.message:String(error)});
  }
};
