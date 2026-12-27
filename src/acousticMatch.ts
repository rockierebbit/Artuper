import type {AudioReport} from './audio';
export type AcousticProfile={version:1;bpm:number|null;tempoReliable:boolean;bands:number[];dynamicRange:number;contrast:number;duration:number;active:boolean};
export type AcousticReference={id:string;label:string;title:string;url:string;profile:AcousticProfile};
export const referenceKey='artuper.acoustic-references.v1';
export function makeAcousticProfile(r:AudioReport):AcousticProfile{
 const sorted=r.waveform.filter(Number.isFinite).sort((a,b)=>a-b),hi=sorted[Math.floor(sorted.length*.9)]??0,lo=sorted[Math.floor(sorted.length*.2)]??0;
 return {version:1,bpm:r.bpm,tempoReliable:!!r.bpm&&!r.tempoAmbiguous&&r.confidence>=.2,bands:r.bands.map(v=>Math.max(0,Math.min(100,v))),dynamicRange:Math.max(0,Math.min(60,r.dynamicRange)),contrast:hi>0?Math.max(0,Math.min(1,1-lo/hi)):0,duration:r.duration,active:r.rmsDb>-65&&r.duration>=10};
}
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
export function acousticComparison(a:AcousticProfile,b:AcousticProfile){
 if(!a.active||!b.active||a.bands.length!==3||b.bands.length!==3)return null;
 const band=clamp(1-a.bands.reduce((sum,v,i)=>sum+Math.abs(v-b.bands[i]),0)/100);
 const dynamics=clamp(1-Math.abs(a.dynamicRange-b.dynamicRange)/24);
 const arrangement=clamp(1-Math.abs(a.contrast-b.contrast));
 const tempo=a.tempoReliable&&b.tempoReliable&&a.bpm&&b.bpm?clamp(1-Math.abs(a.bpm-b.bpm)/24):null;
 const components=[{name:'Tonal balance',score:band,weight:.35},{name:'Dynamic range',score:dynamics,weight:.15},{name:'Section contrast',score:arrangement,weight:.15},...(tempo!==null?[{name:'Tempo',score:tempo,weight:.35}]:[])];
 const score=Math.round(100*components.reduce((s,v)=>s+v.score*v.weight,0)/components.reduce((s,v)=>s+v.weight,0));
 return {score,components:components.map(c=>({name:c.name,score:Math.round(c.score*100)})),tempoCompared:tempo!==null};
}
export function rankAcousticLabels(tracks:readonly {acoustic?:AcousticProfile}[],refs:readonly AcousticReference[]){
 const measured=tracks.filter(t=>t.acoustic?.active),labels=[...new Set(refs.map(r=>r.label))];return labels.flatMap(label=>{
  const choices=refs.filter(r=>r.label===label&&r.profile.active);
  const perTrack=measured.map(t=>choices.map(r=>acousticComparison(t.acoustic!,r.profile)?.score).filter((x):x is number=>x!=null).sort((a,b)=>b-a)[0]).filter((v):v is number=>v!=null);
  return perTrack.length?[{label,score:Math.round(perTrack.reduce((s,v)=>s+v,0)/perTrack.length),references:choices.length,tracks:perTrack.length}]:[];
 }).sort((a,b)=>b.score-a.score||b.references-a.references);
}
export function readAcousticReferences():AcousticReference[]{try{const rows=JSON.parse(localStorage.getItem(referenceKey)??'[]');return Array.isArray(rows)?rows.filter(r=>r?.profile?.version===1&&typeof r.label==='string'&&typeof r.title==='string'):[];}catch{return []}}
