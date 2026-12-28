// Low-cost local signal features. Not a learned embedding or a genre classifier.
export type AudioTexture={spectrum:number[];flatness:number;tonalFocus:number;pulse:number;transients:number};
const avg=(v:number[])=>v.reduce((s,x)=>s+x,0)/Math.max(1,v.length);
const median=(v:number[])=>[...v].sort((a,b)=>a-b)[Math.floor(v.length/2)]??0;
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
export function measureAudioTexture(audio:AudioBuffer,envelope:number[]):AudioTexture|undefined{
 const size=2048,sr=audio.sampleRate,stride=Math.max(1,Math.floor(sr/16000)),rate=sr/stride,span=size*stride;
 const count=Math.min(192,Math.floor(audio.length/span));if(count<8)return;
 const ch=Array.from({length:Math.min(2,audio.numberOfChannels)},(_,i)=>audio.getChannelData(i));
 const window=Array.from({length:size},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(size-1)));
 const edges=[0,80,160,320,640,1280,2560,5120,Infinity],rows:number[][]=[],flats:number[]=[],tonals:number[]=[];
 const levels:number[]=[];
 for(let frame=0;frame<count;frame++){
  const start=Math.floor(frame*(audio.length-span)/(count-1));const re=new Float64Array(size),im=new Float64Array(size);
  for(let i=0;i<size;i++){let x=0;for(const c of ch)x+=c[start+i*stride]/ch.length;re[i]=x*window[i];}
  const rms=Math.sqrt(re.reduce((s,v)=>s+v*v,0)/size);if(rms<.002)continue;
  for(let i=1,j=0;i<size;i++){let b=size>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j)[re[i],re[j]]=[re[j],re[i]];}
  for(let len=2;len<=size;len*=2){const h=len/2;for(let j=0;j<h;j++){const c=Math.cos(-2*Math.PI*j/len),s=Math.sin(-2*Math.PI*j/len);for(let i=j;i<size;i+=len){const k=i+h,a=re[k]*c-im[k]*s,b=re[k]*s+im[k]*c;re[k]=re[i]-a;im[k]=im[i]-b;re[i]+=a;im[i]+=b;}}}
  const bins=Array<number>(8).fill(0),powers:number[]=[],chroma=Array<number>(12).fill(0);
  for(let k=1;k<size/2;k++){const freq=k*rate/size,energy=re[k]**2+im[k]**2;const band=edges.findIndex((v,i)=>i>0&&freq<v)-1;if(band>=0)bins[band]+=energy;if(freq>=200&&freq<5000)powers.push(energy);if(freq>=150&&freq<2200&&energy>(re[k-1]**2+im[k-1]**2)&&energy>(re[k+1]**2+im[k+1]**2)){const note=Math.round(69+12*Math.log2(freq/440));chroma[((note%12)+12)%12]+=Math.sqrt(energy);}}
  const total=bins.reduce((s,v)=>s+v,0);if(!total)continue;
  levels.push(rms);rows.push(bins.map(v=>v/total));
  flats.push(clamp(Math.exp(avg(powers.map(v=>Math.log(v+1e-12))))/(avg(powers)+1e-12)));
  const csum=chroma.reduce((s,v)=>s+v,0);tonals.push(csum?clamp((Math.max(...chroma)/csum-1/12)/(1-1/12)):0);
 }
 // Ignore very quiet breakdown samples while keeping multiple sections of the track.
 const gate=median(levels)*.4,active=rows.map((_,i)=>i).filter(i=>levels[i]>=gate);if(active.length<5)return;
 const spectrum=Array.from({length:8},(_,j)=>avg(active.map(i=>rows[i][j])));
 const sorted=[...envelope].sort((a,b)=>a-b),norm=sorted[Math.floor(sorted.length*.9)]??0;
 if(!norm)return;
 const env=envelope.map(v=>Math.min(1.5,v/norm)),onsets=env.map((v,i)=>i?Math.max(0,v-env[i-1]):0);
 const transient=clamp(avg(onsets)*12);
 // Envelope autocorrelation of ~250–1000 ms, after local mean removal.
 const mean=avg(env),centered=env.map(v=>v-mean),power=centered.reduce((s,v)=>s+v*v,0)||1;
 let pulse=0;for(let lag=25;lag<=100;lag++){let sum=0;for(let i=lag;i<centered.length;i+=2)sum+=centered[i]*centered[i-lag];pulse=Math.max(pulse,clamp(sum*2/power));}
 return {spectrum,flatness:median(active.map(i=>flats[i])),tonalFocus:median(active.map(i=>tonals[i])),pulse,transients:transient};
}
