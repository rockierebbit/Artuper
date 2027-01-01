import {adjacent,normalizeStyle,termsFor} from './styleMatching';
import type {PitchTrack} from './labelPitch';
import type {DirectoryEntry} from './outreachDirectory';
import type {ContextualLabel} from './contextualVibe';
import type {AcousticProfile} from './acousticMatch';

type Catalogue = Pick<DirectoryEntry,'exactStyles'|'relatedStyles'>;
type AudioEvidence = Pick<ContextualLabel,'contrast'|'nearest'|'artists'|'rank'> & {
  votes?: Array<{row: Pick<ContextualLabel,'contrast'>}>;
};
const weights = {audio:50, primary:30, secondary:10, rhythm:10} as const;
type Signal = keyof typeof weights;
type Values = Record<Signal,number|null>;
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const average=(xs:number[])=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
const valid=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n);
const bpm=(n:unknown):n is number=>valid(n)&&n>=55&&n<=220;

// termsFor also includes a joined key for catalogue lookups. Keep only the
// ordered individual styles, preserving aliases such as Peak Time / Driving Techno.
export function orderedStyles(style:string){
  const keys=termsFor(style);
  return keys.length>1 ? keys.slice(1) : keys;
}

function stylesFor(style:string,entry:Catalogue){
  const [main,...other]=orderedStyles(style);
  const direct=entry.exactStyles.map(normalizeStyle).filter(Boolean);
  const related=(entry.relatedStyles??[]).map(normalizeStyle).filter(Boolean);
  if(!main||!(direct.length||related.length))return {primary:null,secondary:null};
  const match=(s:string)=>{
    if(direct.includes(s))return 1;
    if(related.includes(s))return .5;
    return direct.some(d=>adjacent(s,d)) ? .25 : 0;
  };
  // A list of extra tags has one shared budget. Never count the primary twice.
  return {primary:match(main),secondary:other.length?Math.max(...other.map(match)):null};
}

function movement(track:PitchTrack,refs:AcousticProfile[],medianBpm?:number|null){
  const a=track.acoustic;
  const tempo=bpm(track.bpm)?track.bpm:a?.tempoReliable&&bpm(a.bpm)?a.bpm:null;
  const referenceTempo=average(refs.flatMap(r=>r.tempoReliable&&bpm(r.bpm)?[r.bpm]:[]))??medianBpm;
  const pace=tempo!==null&&bpm(referenceTempo)?clamp(1-Math.abs(tempo-referenceTempo)/24):null;
  // Pulse/transients and section contrast are proxies, not genre predictions.
  const contrast=average(refs.flatMap(r=>valid(a?.contrast)&&valid(r.contrast)?
    [clamp(1-Math.abs(a.contrast-r.contrast))]:[]));
  const energy=average(refs.flatMap(r=>{
    const x=a?.texture,y=r.texture;
    if(!x||!y||![x.pulse,y.pulse,x.transients,y.transients].every(valid))return [];
    return [clamp(1-(Math.abs(x.pulse-y.pulse)+Math.abs(x.transients-y.transients))/2)];
  }));
  return average([pace,contrast,energy].filter(valid));
}

// Missing evidence contributes neither support nor opposition. Sorting uses
// centred points, so a tag alone can never become a perfect audio score.
export function weightedMatch(track:PitchTrack,entry:Catalogue,audio?:AudioEvidence,medianBpm?:number|null){
  const eligible=audio&&valid(audio.rank)&&audio.rank>0&&audio.artists>=2&&track.acoustic?.active?audio:null;
  const contrast=eligible?average((eligible.votes?.length?eligible.votes.map(v=>v.row.contrast):[eligible.contrast]).filter(valid)):null;
  const references=eligible?.nearest.map(x=>x.reference.profile).filter(p=>p.active)??[];
  const values:Values={
    audio:contrast===null?null:clamp((1+contrast)/2),
    ...stylesFor(track.style,entry),
    rhythm:movement(track,references,medianBpm)
  };
  let score=0,coverage=0;
  for(const key of Object.keys(weights) as Signal[]){
    const value=values[key];
    if(value===null)continue;
    score+=weights[key]*(value-.5);
    coverage+=weights[key];
  }
  return {score,coverage,values};
}

export type WeightedMatch = ReturnType<typeof weightedMatch>;
export function describeMatch(m:WeightedMatch){
  const tags=m.values.primary===1?'Primary genre':m.values.secondary===1?'Secondary genre':'Related style';
  return [tags,m.values.audio===null?'No independent audio':'Audio compared',
    m.values.rhythm===null?'No rhythm data':'Tempo or dynamics compared'].join(' · ');
}

// Preserve the original ordering when the evidence and score are tied.
export function compareWeighted(a:WeightedMatch,b:WeightedMatch){
  return b.score-a.score || b.coverage-a.coverage;
}

// A single style without independent audio has no genre hierarchy to test.
// The existing catalogue priority contains more information than tempo alone.
export function rankTrial<T extends {hit:{match:number};fit:{metadata:{genreConflict:boolean}}}>(
  baseline:readonly T[], enabled:boolean, measure:(row:T)=>WeightedMatch
){
  const rows=baseline.map((row,i)=>({...row,original:i+1,test:enabled?measure(row):null}));
  const applied=rows.some(r=>r.test&&(r.test.values.secondary!==null||r.test.values.audio!==null));
  if(applied)rows.sort((a,b)=>
    Number(a.fit.metadata.genreConflict)-Number(b.fit.metadata.genreConflict)||
    b.hit.match-a.hit.match||compareWeighted(a.test!,b.test!));
  return {rows,applied};
}
