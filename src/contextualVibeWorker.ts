import {benchmarkContextual} from './contextualVibe';
import type {AcousticReference} from './acousticMatch';
const worker=self as unknown as {onmessage:((event:MessageEvent<AcousticReference[]>)=>void)|null;postMessage:(data:unknown)=>void};
worker.onmessage=({data})=>{
 try{worker.postMessage({type:'result',artist:benchmarkContextual(data),time:benchmarkContextual(data,true)});}
 catch(e){worker.postMessage({type:'error',message:e instanceof Error?e.message:'Benchmark failed'});}
};
