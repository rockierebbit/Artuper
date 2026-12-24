import {profileAudio,type MusicProfile} from './music';
import {analyzeIntegratedLoudness} from './trackLoudness';
export type AudioReport={duration:number; bpm:number|null; confidence:number; rmsDb:number; peakDb:number; dynamicRange:number; bands:number[]; waveform:number[]; sampleRate:number; channels:number; profile:MusicProfile; lufs?:number|null; detectedStyle?:string; musicTags?:{genre:string; mood:string; style:string; candidates:{label:string; votes:number; excerpts:number}[]}};
const db=(v:number)=>20*Math.log10(Math.max(v,1e-8));
function estimateTempo(samples: Float32Array, sampleRate: number) {
  const stride = 16;
  const hop = Math.max(1, Math.round(sampleRate / stride / 100));
  const rate = sampleRate / (stride * hop);
  const alpha = 1 - Math.exp(-2 * Math.PI * 140 * stride / sampleRate);
  const envelope: number[] = [];
  let filtered = 0;
  let power = 0;
  for (let i = 0, count = 0; i < samples.length; i += stride) {
    filtered += alpha * (samples[i] - filtered);
    power += filtered * filtered;
    if (++count === hop) {
      envelope.push(Math.log1p(100 * Math.sqrt(power / hop)));
      count = 0;
      power = 0;
    }
  }
  const onsets = envelope.map((level, i) => Math.max(0, level - envelope[Math.max(0, i - 2)]));
  const seconds = onsets.length / rate;
  const windows: number[][] = [];
  for (let start = 0; start + 8 <= seconds; start += 30) {
    const segment = onsets.slice(Math.round(start * rate), Math.round((start + 30) * rate));
    const mean = segment.reduce((sum, value) => sum + value, 0) / segment.length;
    windows.push(segment.map(value => value - mean));
  }
  let bpm: number | null = null;
  let confidence = 0;
  for (let candidate = 60; candidate <= 200; candidate++) {
    const lag = 60 * rate / candidate;
    const whole = Math.floor(lag);
    const fraction = lag - whole;
    const scores = windows.map(segment => {
      let xy = 0, xx = 0, yy = 0;
      for (let i = whole + 1; i < segment.length; i++) {
        const x = segment[i];
        const y = (1 - fraction) * segment[i - whole] + fraction * segment[i - whole - 1];
        xy += x * y;
        xx += x * x;
        yy += y * y;
      }
      return xy / Math.sqrt(Math.max(1e-12, xx * yy));
    }).sort((a, b) => b - a);
    // Long tracks should support the same tempo in at least two distinct sections.
    const score = scores[1] ?? scores[0] ?? 0;
    if (score > confidence) {
      confidence = score;
      bpm = candidate;
    }
  }
  return {bpm: confidence >= 0.25 ? bpm : null, confidence};
}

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
 const tempo = estimateTempo(channels[0], sr);
 const total=lo+mi+hi||1;
 return {duration:b.duration,...tempo,rmsDb:db(Math.sqrt(sum/n)),peakDb:db(peak),lufs:analyzeIntegratedLoudness(b),dynamicRange:levels.length>1?levels[Math.floor((levels.length-1)*.9)]-levels[Math.floor((levels.length-1)*.1)]:0,bands:[lo,mi,hi].map(v=>100*v/total),waveform,sampleRate:sr,channels:b.numberOfChannels,profile:profileAudio(b,envelope,[lo,mi,hi].map(v=>100*v/total))};
 }finally{await ctx.close();}
}
