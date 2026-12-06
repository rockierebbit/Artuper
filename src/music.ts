import {estimateTrackKey} from './trackKey';

export type MusicProfile={key:string|null; keyMargin:number; clips:{start:number;end:number;score:number}[]; activity:string; brightness:string};
export function profileAudio(b:AudioBuffer,envelope:number[],bands:number[]):MusicProfile{
 const seconds:number[]=[];for(let i=0;i+100<=envelope.length;i+=100)seconds.push(Math.sqrt(envelope.slice(i,i+100).reduce((s,v)=>s+v*v,0)/100));
 const candidates:MusicProfile['clips']=[];const len=Math.min(15,seconds.length);
 if(len>=5)for(let i=0;i+len<=seconds.length;i+=2){const seg=seconds.slice(i,i+len);const avg=seg.reduce((s,v)=>s+v,0)/len;const contrast=Math.max(0,avg-(seconds[Math.max(0,i-3)]??avg));candidates.push({start:i,end:i+len,score:avg+.3*contrast});}
 candidates.sort((a,b)=>b.score-a.score);const clips:MusicProfile['clips']=[];for(const c of candidates){if(c.score>0&&clips.every(x=>c.end<=x.start||c.start>=x.end))clips.push(c);if(clips.length===3)break;}
 const max=candidates[0]?.score||1;for(const c of clips)c.score=Math.round(100*c.score/max);
 const avg=seconds.reduce((s,v)=>s+v,0)/Math.max(1,seconds.length);
 return {...estimateTrackKey(b),clips,activity:avg>.25?'High signal level':avg>.08?'Moderate signal level':'Low signal level',brightness:bands[2]>25?'Treble-forward':bands[0]>55?'Bass-forward':'Balanced / midrange-forward'};
}
