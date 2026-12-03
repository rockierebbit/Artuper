import {profileAudio,type MusicProfile} from './music';
export type AudioReport={duration:number; bpm:number|null; confidence:number; rmsDb:number; peakDb:number; dynamicRange:number; bands:number[]; waveform:number[]; sampleRate:number; channels:number; profile:MusicProfile};
const db=(v:number)=>20*Math.log10(Math.max(v,1e-8));
export async function analyzeAudio(file:File):Promise<AudioReport>{
 if(file.size>100*1024*1024)throw new Error('Choose an audio file under 100 MB.');
 const ctx=new AudioContext();
 try{
 const b=await ctx.decodeAudioData(await file.arrayBuffer());
 const sr=b.sampleRate,n=b.length;
 if(!n)throw new Error('Empty audio file.');
 const channels=Array.from({length:b.numberOfChannels},(_,i)=>b.getChannelData(i));
 let sum=0,peak=0;const waveform=Array<number>(96).fill(0);
 const hop=Math.max(1,Math.round(sr/100));const envelope:number[]=[];const levels:number[]=[];
 let low=0,mid=0,lo=0,mi=0,hi=0,block=0;
 const a=1-Math.exp(-2*Math.PI*180/sr),c=1-Math.exp(-2*Math.PI*2500/sr);
 for(let i=0;i<n;i++){
 let x=0,p=0;for(const ch of channels){x+=ch[i]/channels.length;p+=ch[i]*ch[i]/channels.length;peak=Math.max(peak,Math.abs(ch[i]));}
 sum+=p;block+=p;const k=Math.min(95,Math.floor(i/n*96));waveform[k]=Math.max(waveform[k],Math.sqrt(p));
 low+=a*(x-low);mid+=c*(x-mid);lo+=low*low;mi+=(mid-low)**2;hi+=(x-mid)**2;
 if((i+1)%hop===0){envelope.push(Math.sqrt(block/hop));block=0;}
 }
 for(let i=0;i+100<=envelope.length;i+=100)levels.push(db(Math.sqrt(envelope.slice(i,i+100).reduce((s,v)=>s+v*v,0)/100)));
 levels.sort((a,b)=>a-b);
 const onset=envelope.map((v,i)=>Math.max(0,Math.log1p(v*100)-Math.log1p((envelope[i-1]??v)*100)));
 const mean=onset.reduce((s,v)=>s+v,0)/Math.max(1,onset.length);const centered=onset.map(v=>v-mean);
 const scores:{lag:number;score:number}[]=[];
 for(let lag=33;lag<=100;lag++){let xy=0,xx=0,yy=0;for(let i=lag;i<centered.length;i++){const x=centered[i],y=centered[i-lag];xy+=x*y;xx+=x*x;yy+=y*y;}scores.push({lag,score:xy/Math.sqrt(Math.max(1e-12,xx*yy))});}
 scores.sort((a,b)=>b.score-a.score);const best=scores[0];const total=lo+mi+hi||1;
 return {duration:b.duration,bpm:b.duration>=8&&best.score>.12?Math.round(6000/best.lag):null,confidence:Math.max(0,best.score),rmsDb:db(Math.sqrt(sum/n)),peakDb:db(peak),dynamicRange:levels.length>1?levels[Math.floor((levels.length-1)*.9)]-levels[Math.floor((levels.length-1)*.1)]:0,bands:[lo,mi,hi].map(v=>100*v/total),waveform,sampleRate:sr,channels:b.numberOfChannels,profile:profileAudio(b,envelope,[lo,mi,hi].map(v=>100*v/total))};
 }finally{await ctx.close();}
}
