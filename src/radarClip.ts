import {analyzeAudio} from './audio';
import {makeAcousticProfile} from './acousticMatch';
export type RadarClip={start:number;end:number;score:number;openingScore?:number;sustainScore?:number};
export type EnergyFrame={rms:number;motion:number};
// 20 second exact windows. Normalise against the track, not other masters.
export function chooseRadarClips(frames:EnergyFrame[],duration:number):RadarClip[]{
 const length=Math.floor(duration);if(length<20||frames.length<20)return [];
 const sorted=frames.map(x=>x.rms).filter(x=>Number.isFinite(x)).sort((a,b)=>a-b);
 const scale=sorted[Math.floor(sorted.length*.9)]||0;if(scale<.0001)return [];
 const motion=frames.map(x=>x.motion).sort((a,b)=>a-b);const motionScale=motion[Math.floor(motion.length*.9)]||1;
 const scores:RadarClip[]=[];
 for(let start=0;start+20<=Math.min(length,frames.length);start++){
  const w=frames.slice(start,start+20),energy=w.map(f=>Math.min(1.2,f.rms/scale)),average=energy.reduce((a,b)=>a+b,0)/20;
  const normMotion=w.map(f=>Math.min(1,Math.max(0,f.motion/motionScale)));
  const audible=energy.filter(x=>x>.18).length/20,front=energy.slice(0,3),back=energy.slice(-4).reduce((a,b)=>a+b,0)/4;
  // A&R starts at t=0: do not optimise for a drop that arrives after the listener has left.
  if(audible<.85||average<.25||front[0]<.25||Math.min(...front)<.20)continue;
  const frontLevel=front.reduce((a,b)=>a+b,0)/3,frontMotion=normMotion.slice(0,3).reduce((a,b)=>a+b,0)/3;
  const opening=Math.min(1,.40*Math.min(1,front[0])+.30*Math.min(1,frontLevel)+.20*frontMotion+.10*Math.min(1,Math.min(...front)));
  const drive=normMotion.reduce((a,b)=>a+b,0)/20;
  const sustain=Math.min(1,.45*Math.min(1,average)+.25*audible+.20*drive+.10*Math.min(1,back));
  const variation=Math.min(.35,Math.max(...energy)-Math.min(...energy))/.35;
  const score=Math.round(100*(.55*opening+.40*sustain+.05*variation));
  scores.push({start,end:start+20,score,openingScore:Math.round(opening*100),sustainScore:Math.round(sustain*100)});

 }
 const result:RadarClip[]=[];for(const c of scores.sort((a,b)=>b.score-a.score||a.start-b.start)){if(result.every(p=>c.end<=p.start||c.start>=p.end)){result.push(c);if(result.length===3)break;}}
 return result;
}
export function measureRadarClips(buffer:AudioBuffer):RadarClip[]{
 const sr=buffer.sampleRate,duration=buffer.duration,frames:EnergyFrame[]=[];const channels=Array.from({length:Math.min(2,buffer.numberOfChannels)},(_,i)=>buffer.getChannelData(i));
 const step=Math.max(1,Math.floor(sr/11025));
 for(let sec=0;sec<Math.floor(duration);sec++){
  let rms=0,attack=0,previous=0,count=0,blocks=0,blockEnergy=0,blockN=0;
  for(let i=sec*sr;i<Math.min(buffer.length,(sec+1)*sr);i+=step){
   let energy=0;for(const channel of channels)energy+=channel[i]*channel[i]/channels.length;
   rms+=energy;count++;blockEnergy+=energy;blockN++;
   if(blockN>=Math.max(1,Math.floor(sr/step/20))){const level=Math.sqrt(blockEnergy/blockN);if(blocks)attack+=Math.max(0,level-previous);previous=level;blocks++;blockEnergy=0;blockN=0;}
  }
  frames.push({rms:Math.sqrt(rms/Math.max(1,count)),motion:attack/Math.max(1,blocks-1)});
 }
 return chooseRadarClips(frames,duration);
}
export async function inspectRadarFile(file:File){
 let clips:RadarClip[]=[];const report=await analyzeAudio(file,buffer=>{clips=measureRadarClips(buffer)});
 return {clips,duration:report.duration,acoustic:makeAcousticProfile(report)};
}
