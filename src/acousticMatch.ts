import type {AudioReport} from './audio';
import type {AudioTexture} from './audioTexture';
import {semanticComparison,scoreSemanticHook,type SemanticProfile} from './semanticAudio';
import type {RadarClip} from './radarClip';
import {normalizeStyle} from './styleMatching';
export type AcousticProfile={localV1?:import('./labelModels').Extras;version:1;bpm:number|null;tempoReliable:boolean;tempoAlternatives?:number[];bands:number[];dynamicRange:number;contrast:number;duration:number;active:boolean;texture?:AudioTexture;semantic?:SemanticProfile};
export type AcousticReference={id:string;label:string;title:string;url:string;profile:AcousticProfile;artist?:string;released?:string};
export const referenceKey='artuper.acoustic-references.v1';
export function makeAcousticProfile(r:AudioReport):AcousticProfile{
 const sorted=r.waveform.filter(Number.isFinite).sort((a,b)=>a-b),hi=sorted[Math.floor(sorted.length*.9)]??0,lo=sorted[Math.floor(sorted.length*.2)]??0;
 const pulseAlternatives=r.bpm&&r.confidence>=.45&&r.tempoAmbiguous&&r.tempoCandidates?.length&&r.tempoCandidates.every(c=>c.correlation>=.25&&(Math.abs(c.bpm-r.bpm!)<=2||Math.abs(c.bpm/r.bpm!-2)<.04||Math.abs(r.bpm!/c.bpm-2)<.04))?[...new Set(r.tempoCandidates.map(c=>c.bpm))]:undefined;
 return {version:1,bpm:r.bpm,tempoReliable:!!r.bpm&&!r.tempoAmbiguous&&r.confidence>=.2,tempoAlternatives:pulseAlternatives,bands:r.bands.map(v=>Math.max(0,Math.min(100,v))),dynamicRange:Math.max(0,Math.min(60,r.dynamicRange)),contrast:hi>0?Math.max(0,Math.min(1,1-lo/hi)):0,duration:r.duration,active:r.rmsDb>-65&&r.duration>=10,texture:r.texture};
}
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const finite=(v:number)=>Number.isFinite(v);
export function acousticComparison(a:AcousticProfile,b:AcousticProfile){
 if(!a.active||!b.active||a.bands.length!==3||b.bands.length!==3||![...a.bands,...b.bands,a.dynamicRange,b.dynamicRange,a.contrast,b.contrast].every(finite))return null;
 const band=clamp(1-a.bands.reduce((sum,v,i)=>sum+Math.abs(v-b.bands[i]),0)/100);
 const dynamics=clamp(1-Math.abs(a.dynamicRange-b.dynamicRange)/24);
 const arrangement=clamp(1-Math.abs(a.contrast-b.contrast));
 const choices=(p:AcousticProfile)=>p.tempoReliable&&p.bpm?[p.bpm]:(p.tempoAlternatives??[]).filter(v=>finite(v)&&v>=55&&v<=220).slice(0,4);
 const ax=choices(a),bx=choices(b),exactTempo=a.tempoReliable&&b.tempoReliable;
 const distance=ax.length&&bx.length?Math.min(...ax.flatMap(x=>bx.map(y=>Math.abs(x-y)))):null;
 const tempo=distance===null?null:clamp(1-distance/24);
 const x=a.texture,y=b.texture,texture=!!(x&&y&&x.spectrum.length===8&&y.spectrum.length===8&&[...x.spectrum,...y.spectrum,x.flatness,y.flatness,x.tonalFocus,y.tonalFocus,x.pulse,y.pulse,x.transients,y.transients].every(finite));
 const components=[{name:'Tonal balance',score:band,weight:.23},{name:'Dynamic range',score:dynamics,weight:.12},{name:'Section contrast',score:arrangement,weight:.1},...(tempo!==null?[{name:exactTempo?'Tempo':'Tempo pulse (half/double unresolved)',score:tempo,weight:exactTempo?.25:.13}]:[]),...(texture&&x&&y?[{name:'Spectral texture',score:clamp(1-x.spectrum.reduce((s,v,i)=>s+Math.abs(v-y.spectrum[i]),0)),weight:.16},{name:'Tonality / noise texture',score:clamp(1-2*(Math.abs(x.flatness-y.flatness)+Math.abs(x.tonalFocus-y.tonalFocus))/2),weight:.10},{name:'Pulse / transient activity',score:clamp(1-1.6*(Math.abs(x.pulse-y.pulse)+Math.abs(x.transients-y.transients))/2),weight:.14}]:[])];
 const technicalScore=Math.round(100*components.reduce((s,v)=>s+v.score*v.weight,0)/components.reduce((s,v)=>s+v.weight,0));
 const semanticScore=semanticComparison(a.semantic,b.semantic);
 const score=semanticScore===null?technicalScore:Math.round(.4*technicalScore+.6*semanticScore);
 return {score,technicalScore,semanticScore,components:[...components.map(c=>({name:c.name,score:Math.round(c.score*100)})),...(semanticScore===null?[]:[{name:'CLAP semantic cosine',score:semanticScore}])],tempoCompared:tempo!==null,textureCompared:texture};
}
export function labelKey(name:string){const key=normalizeStyle(name);return ({rsntmusic:'rsnt'} as Record<string,string>)[key]??key;}
/** A credited collaboration or remixer must not become an independent artist sample. */
export function creditedArtists(reference:Pick<AcousticReference,'artist'|'title'>):string[]{
 const split=(name:string)=>name.split(/,|\s+&\s+|\s+and\s+|\s+feat\.?\s+/i).map(normalizeStyle).filter(Boolean);
 const remix=reference.title.match(/\(([^()]+?) (?:Extended |Original )?Remix\)/i)?.[1];
 return [...new Set([...split(reference.artist??''),...split(remix??'')])];
}
export function artistOverlap(a:Pick<AcousticReference,'artist'|'title'>,b:Pick<AcousticReference,'artist'|'title'>){
 const x=new Set(creditedArtists(a));return creditedArtists(b).some(v=>x.has(v));
}
/** Connected credit groups: A+B and B+C are correlated, not two independent samples. */
export function independentArtistGroups(refs:readonly Pick<AcousticReference,'artist'|'title'>[]){
 const groups:Set<string>[]=[];
 for(const ref of refs){
  const artists=creditedArtists(ref);if(!artists.length)continue;
  const next=new Set(artists);
  for(let i=groups.length-1;i>=0;i--)if([...groups[i]].some(a=>next.has(a))){for(const a of groups[i])next.add(a);groups.splice(i,1);}
  groups.push(next);
 }
 return groups.length;
}
export function catalogueSimilarity(scores:number[]){if(!scores.length)return null;const v=[...scores].sort((a,b)=>b-a),avg=(x:number[])=>x.reduce((s,n)=>s+n,0)/x.length;
 // Robust nearest neighbourhood, not a single cherry-picked match or one centroid.
 const near=avg(v.slice(0,Math.min(3,v.length))),middle=avg(v.slice(Math.floor((v.length-1)/2),Math.floor(v.length/2)+1));
 return Math.round(.6*near+.4*middle);
}
export function compareLabelAudio(profile:AcousticProfile|undefined,label:string,refs:readonly AcousticReference[]){
 const unique=new Map<string,AcousticReference>();
 for(const r of refs){if(labelKey(r.label)!==labelKey(label)||!r.profile.active)continue;const key=normalizeStyle((r.artist??'')+' '+r.title.replace(/\s+(original mix|extended mix|radio edit)$/i,''));if(!key)continue;
  // Same title / artist or identical extracted fingerprint cannot inflate sample size.
  const signature=JSON.stringify({...r.profile,semantic:undefined});
  if(!unique.has(key)&&![...unique.values()].some(x=>JSON.stringify({...x.profile,semantic:undefined})===signature))unique.set(key,r);
 }
 const comparisons=profile?[...unique.values()].flatMap(r=>{const c=acousticComparison(profile,r.profile);return c?[{...c,reference:r}]:[]}):[];
 comparisons.sort((a,b)=>b.score-a.score);const score=catalogueSimilarity(comparisons.map(c=>c.score));const artists=independentArtistGroups(comparisons.map(c=>c.reference));
 const isDated=(c:typeof comparisons[number])=>{const d=Date.parse(c.reference.released??'');return /^https:\/\//i.test(c.reference.url)&&Number.isFinite(d)&&d<=Date.now()&&Date.now()-d<=730*86400000};
 const rich=comparisons.filter(c=>c.textureCompared&&c.tempoCompared).length,dated=comparisons.filter(isDated).length;
 const eligible=comparisons.filter(c=>isDated(c)&&c.textureCompared&&c.tempoCompared);
 const artistCount=(list:typeof comparisons)=>independentArtistGroups(list.map(c=>c.reference));
 const confidence=eligible.length>=3&&artistCount(eligible)>=2?'multi-reference':comparisons.length?'limited':'none';
 const semanticRefs=comparisons.filter(c=>c.semanticScore!==null);
 const semanticEligible=eligible.filter(c=>c.semanticScore!==null);
 const semanticScore=catalogueSimilarity(semanticRefs.map(c=>c.semanticScore!));
 const semanticConfidence=semanticEligible.length>=3&&artistCount(semanticEligible)>=2?'multi-reference':semanticRefs.length?'limited':'none';
 return {score,count:comparisons.length,artists,rich,dated,confidence,semanticScore,semanticCount:semanticRefs.length,semanticConfidence,compared:comparisons,nearest:comparisons.slice(0,3)};

}
export function recommendLabelHook(profile:AcousticProfile|undefined,clips:readonly RadarClip[],refs:readonly AcousticReference[]){
 if(!profile?.semantic)return null;
 const candidates=clips.flatMap(clip=>{
  if(clip.openingScore===undefined||clip.openingScore<65)return [];
  const scores=refs.flatMap(r=>{const s=scoreSemanticHook(profile.semantic,clip.start,r.profile.semantic);return s===null?[]:[s]});
  const match=catalogueSimilarity(scores);return match===null?[]:[{start:clip.start,end:clip.end,semanticScore:match,opening:clip.openingScore,score:Math.round(.55*clip.score+.45*match),references:scores.length}];
 });
 return candidates.sort((a,b)=>b.score-a.score||b.opening-a.opening)[0]??null;
}
export function rankAcousticLabels(tracks:readonly {acoustic?:AcousticProfile}[],refs:readonly AcousticReference[]){
 return [...new Set(refs.map(r=>r.label))].flatMap(label=>{
  const results=tracks.map(t=>compareLabelAudio(t.acoustic,label,refs)).filter(c=>c.score!==null);
  return results.length?[{label,score:Math.round(results.reduce((s,c)=>s+c.score!,0)/results.length),references:Math.max(...results.map(c=>c.count)),tracks:results.length,confidence:results.every(c=>c.confidence==='multi-reference')?'multi-reference':'limited'}]:[];
 }).sort((a,b)=>b.score-a.score||b.references-a.references);
}
export function readAcousticReferences():AcousticReference[]{try{const rows=JSON.parse(localStorage.getItem(referenceKey)??'[]');return Array.isArray(rows)?rows.filter(r=>r?.profile?.version===1&&typeof r.label==='string'&&typeof r.title==='string'):[];}catch{return []}}
