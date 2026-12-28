import {acousticComparison,catalogueSimilarity,labelKey,type AcousticReference} from './acousticMatch';
import {referenceIdentity} from './libraryImport';
import {validSemantic} from './semanticAudio';
import {normalizeStyle} from './styleMatching';
/** Artist-separated leave-one-out retrieval. Not an A&R acceptance test. */
export function benchmarkVibe(refs:readonly AcousticReference[]){
 const unique=new Map<string,AcousticReference>();
 for(const r of refs)if(r.artist&&validSemantic(r.profile.semantic))unique.set(referenceIdentity(r.label,r.artist,r.title),r);
 const rows=[...unique.values()],groups=[...new Set(rows.map(r=>labelKey(r.label)))];
 let trials=0,techTop1=0,aiTop1=0,techTop3=0,aiTop3=0;
 for(const demo of rows){
  const artist=normalizeStyle(demo.artist??''),filter=rows.filter(r=>normalizeStyle(r.artist??'')!==artist&&referenceIdentity(r.label,r.artist??'',r.title)!==referenceIdentity(demo.label,demo.artist??'',demo.title));
  const candidates=groups.flatMap(label=>{
   const peers=filter.filter(r=>labelKey(r.label)===label);if(peers.length<2)return [];
   const comps=peers.flatMap(r=>{const c=acousticComparison(demo.profile,r.profile);return c&&c.semanticScore!==null?[c]:[]});
   const tech=catalogueSimilarity(comps.map(c=>c.technicalScore)),ai=catalogueSimilarity(comps.map(c=>c.score));return tech===null||ai===null?[]:[{label,tech,ai}];
  });
  const expected=labelKey(demo.label);if(candidates.length<3||!candidates.some(c=>c.label===expected))continue;
  const rank=(key:'tech'|'ai')=>[...candidates].sort((a,b)=>b[key]-a[key]||a.label.localeCompare(b.label)).findIndex(c=>c.label===expected);
  // Ties are resolved by the same deterministic order in both baselines.
  const a=rank('tech'),b=rank('ai');trials++;if(a===0)techTop1++;if(b===0)aiTop1++;if(a<3)techTop3++;if(b<3)aiTop3++;
 }
 return {trials,labels:groups.length,techTop1,aiTop1,techTop3,aiTop3};
}
