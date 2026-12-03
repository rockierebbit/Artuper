export type MusicProfile={key:string|null; keyMargin:number; clips:{start:number;end:number;score:number}[]; activity:string; brightness:string};
export function profileAudio(b:AudioBuffer,envelope:number[],bands:number[]):MusicProfile{
 const sr=b.sampleRate, ch=b.getChannelData(0), chroma=Array<number>(12).fill(0);
 // Sparse Goertzel analysis across the track; normalized pitch-class energy.
 const step=Math.max(1,Math.floor(sr/11025)), rate=sr/step, size=2048;
 const frames=Math.min(100,Math.floor(ch.length/(size*step)));
 for(let f=0;f<frames;f++){
 const start=Math.floor(f*Math.max(0,ch.length-size*step)/Math.max(1,frames-1));
 const frame=Array.from({length:size},(_,i)=>ch[start+i*step]*(.5-.5*Math.cos(2*Math.PI*i/(size-1))));
 for(let note=48;note<=83;note++){
 const coeff=2*Math.cos(2*Math.PI*440*2**((note-69)/12)/rate);let s1=0,s2=0;
 for(const x of frame){const s=x+coeff*s1-s2;s2=s1;s1=s;}
 chroma[note%12]+=Math.sqrt(Math.max(0,s1*s1+s2*s2-coeff*s1*s2));
 }}
 const major=[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88],minor=[6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17],names=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
 const corr=(a:number[],p:number[])=>{const am=a.reduce((s,v)=>s+v,0)/12,pm=p.reduce((s,v)=>s+v,0)/12;let xy=0,xx=0,yy=0;for(let i=0;i<12;i++){const x=a[i]-am,y=p[i]-pm;xy+=x*y;xx+=x*x;yy+=y*y;}return xy/Math.sqrt(Math.max(1e-12,xx*yy));};
 const keys=names.flatMap((name,k)=>[major,minor].map((p,m)=>({name:name+(m?' minor':' major'),score:corr(chroma,Array.from({length:12},(_,i)=>p[(i-k+12)%12]))}))).sort((a,b)=>b.score-a.score);
 const margin=keys[0].score-keys[1].score;
 const seconds:number[]=[];for(let i=0;i+100<=envelope.length;i+=100)seconds.push(Math.sqrt(envelope.slice(i,i+100).reduce((s,v)=>s+v*v,0)/100));
 const candidates:MusicProfile['clips']=[];const len=Math.min(15,seconds.length);
 if(len>=5)for(let i=0;i+len<=seconds.length;i+=2){const seg=seconds.slice(i,i+len);const avg=seg.reduce((s,v)=>s+v,0)/len;const contrast=Math.max(0,avg-(seconds[Math.max(0,i-3)]??avg));candidates.push({start:i,end:i+len,score:avg+.3*contrast});}
 candidates.sort((a,b)=>b.score-a.score);const clips:MusicProfile['clips']=[];for(const c of candidates){if(c.score>0&&clips.every(x=>c.end<=x.start||c.start>=x.end))clips.push(c);if(clips.length===3)break;}
 const max=candidates[0]?.score||1;for(const c of clips)c.score=Math.round(100*c.score/max);
 const avg=seconds.reduce((s,v)=>s+v,0)/Math.max(1,seconds.length);
 return {key:frames>=3&&keys[0].score>.45&&margin>.04?keys[0].name:null,keyMargin:margin,clips,activity:avg>.25?'High signal level':avg>.08?'Moderate signal level':'Low signal level',brightness:bands[2]>25?'Treble-forward':bands[0]>55?'Bass-forward':'Balanced / midrange-forward'};
}
