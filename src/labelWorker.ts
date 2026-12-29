import mjs from '../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs?url';
import * as ort from 'onnxruntime-web/wasm';
import wasm from '../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm?url';
ort.env.wasm.numThreads=1;
ort.env.wasm.wasmPaths={mjs:new URL(mjs,self.location.href).href,wasm:new URL(wasm,self.location.href).href};
const sessions=new Map<string,ort.InferenceSession>();
function features(x:Float32Array){
 const y=new Float64Array(160512),a=new Float64Array(512),b=new Float64Array(512),out=new Float32Array(626*96);
 // Windowed sinc anti-aliasing for 48 to 16 kHz.
 const coeff=Array.from({length:61},(_,i)=>{const j=i-30;return (j?Math.sin(Math.PI*j/3)/(Math.PI*j):1/3)*(.5+.5*Math.cos(Math.PI*j/30))});
 for(let i=0;i<160000;i++)for(let j=0;j<61;j++)y[i+256]+=coeff[j]*(x[i*3+j-30]??0);
 const edges=Array.from({length:98},(_,i)=>{const m=(15+27*Math.log(8)/Math.log(6.4))*i/97;return m<15?m*200/3:1000*6.4**((m-15)/27)});
 for(let t=0;t<626;t++){
  for(let i=0;i<512;i++){a[i]=y[t*256+i]*(.5-.5*Math.cos(Math.PI*i/256));b[i]=0}
  for(let i=1,j=0;i<512;i++){let k=256;while(j&k){j^=k;k>>=1}j^=k;if(i<j)[a[i],a[j]]=[a[j],a[i]]}
  for(let h=1;h<512;h*=2)for(let k=0;k<h;k++){
   const c=Math.cos(Math.PI*k/h),s=-Math.sin(Math.PI*k/h);
   for(let i=k;i<512;i+=2*h){const j=i+h,re=c*a[j]-s*b[j],im=c*b[j]+s*a[j];a[j]=a[i]-re;b[j]=b[i]-im;a[i]+=re;b[i]+=im}
  }
  for(let m=0;m<96;m++){
   const l=edges[m],mid=edges[m+1],r=edges[m+2];let power=0;
   for(let i=Math.ceil(l/31.25);i*31.25<r;i++){const f=i*31.25;power+=(a[i]**2+b[i]**2)*Math.min((f-l)/(mid-l),(r-f)/(r-mid))}
   out[t*96+m]=Math.log10(1+20000*power/(r-l));
  }
 }
 return out;
}
self.onmessage=async({data:{id,files,samples}})=>{
 try{
  const mel=features(samples),results=[];
  for(const [key,file] of files as Map<string,File>){
   let session=sessions.get(key);
   if(!session){session=await ort.InferenceSession.create(new Uint8Array(await file.arrayBuffer()),{executionProviders:['wasm']});sessions.set(key,session)}
   const maest=key==='MAEST',input=maest?mel.map(v=>(v-2.06755686)/2.53658564):new Float32Array(64*128*96);
   if(!maest)input.set(mel.subarray(249*96,377*96));
   const output=maest?'activations':'embeddings';
   const result=await session.run({melspectrogram:new ort.Tensor('float32',input,maest?[1,626,96]:[64,128,96])},[output]);
   results.push([key,(result[output].data as Float32Array).slice(0,maest?400:512)]);
  }
  self.postMessage({id,results});
 }catch(e){self.postMessage({id,error:String(e).slice(0,200)})}
};
