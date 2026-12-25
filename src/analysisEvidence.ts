/** Select active, non-overlapping excerpts across a track. The inputs are
 * one-second RMS measurements, not inferred song sections or genre labels. */
export function chooseExcerptStarts(levels: readonly number[], duration: number, excerptSeconds = 10): number[] {
  if (!(duration>0)) return [];
  const length=Math.min(duration,excerptSeconds), last=Math.max(0,duration-length);
  if(last===0)return [0];
  const sample=(start:number)=>{
    const from=Math.floor(start), to=Math.min(levels.length,Math.ceil(start+length));
    let total=0;for(let i=from;i<to;i++)total+=(levels[i]??0)**2;
    return total/Math.max(1,to-from);
  };
  const maxLevel=Math.max(0,...levels);
  const every=Math.max(1,Math.floor(length/2));
  const candidates=[...new Set([0,last,...Array.from({length:Math.floor(last/every)+1},(_,i)=>i*every)])]
    .map(start=>({start,energy:sample(start)}));
  const selected:number[]=[];
  // Prefer one active excerpt in each third, not the loudest section three times.
  for(let third=0;third<3;third++){
    const options=candidates.filter(c=>c.start+length/2>=third*duration/3
      && c.start+length/2<=(third+1)*duration/3
      && selected.every(s=>Math.abs(s-c.start)>=length)
      && c.energy>=Math.max(1e-10,maxLevel**2*0.0064));
    options.sort((a,b)=>b.energy-a.energy||Math.abs(a.start+length/2-(third+0.5)*duration/3)-Math.abs(b.start+length/2-(third+0.5)*duration/3));
    if(options.length)selected.push(options[0].start);
  }
  if(!selected.length){
    const best=candidates.sort((a,b)=>b.energy-a.energy)[0];
    if(best.energy>1e-10)selected.push(best.start);
  }
  return selected.sort((a,b)=>a-b);
}

export function labelResearchStyle(confirmed:string|undefined, detected:string|undefined,candidates:readonly {label:string}[]|undefined) {
  if(confirmed?.trim())return confirmed.trim();
  if(detected?.trim()&&detected!=='Unclear')return detected.trim();
  return [...new Set((candidates??[]).map(c=>c.label.trim()).filter(Boolean))].slice(0,3).join(' / ');
}
