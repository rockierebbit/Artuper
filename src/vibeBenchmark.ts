import {acousticComparison,catalogueSimilarity,labelKey,artistOverlap,creditedArtists,type AcousticReference} from './acousticMatch';
import {referenceIdentity} from './libraryImport';
import {validSemantic} from './semanticAudio';
/** Artist-separated leave-one-out retrieval. Not an A&R acceptance test. */
export function benchmarkVibe(refs:readonly AcousticReference[]){
 const unique=new Map<string,AcousticReference>();
 for(const r of refs)if(creditedArtists(r).length&&validSemantic(r.profile.semantic))unique.set(referenceIdentity(r.label,r.artist??'',r.title),r);
 const rows=[...unique.values()],groups=[...new Set(rows.map(r=>labelKey(r.label)))];
 let trials=0,techTop1=0,aiTop1=0,techTop3=0,aiTop3=0,semanticTop1=0,semanticTop3=0;const testedLabels=new Set<string>();
 for(const demo of rows){
  const filter=rows.filter(r=>!artistOverlap(r,demo)&&referenceIdentity(r.label,r.artist??'',r.title)!==referenceIdentity(demo.label,demo.artist??'',demo.title));
  const candidates=groups.flatMap(label=>{
   const peers=filter.filter(r=>labelKey(r.label)===label);if(peers.length<2)return [];
   const comps=peers.flatMap(r=>{const c=acousticComparison(demo.profile,r.profile);return c&&c.semanticScore!==null?[c]:[]});
   const tech=catalogueSimilarity(comps.map(c=>c.technicalScore)),ai=catalogueSimilarity(comps.map(c=>c.score)),semantic=catalogueSimilarity(comps.map(c=>c.semanticScore!));return tech===null||ai===null||semantic===null?[]:[{label,tech,ai,semantic}];
  });
  const expected=labelKey(demo.label);if(candidates.length<3||!candidates.some(c=>c.label===expected))continue;
  const rank=(key:'tech'|'ai'|'semantic')=>[...candidates].sort((a,b)=>b[key]-a[key]||a.label.localeCompare(b.label)).findIndex(c=>c.label===expected);
  // Ties are resolved by the same deterministic order in both baselines.
  const a=rank('tech'),b=rank('ai'),c=rank('semantic');trials++;testedLabels.add(expected);if(a===0)techTop1++;if(b===0)aiTop1++;if(c===0)semanticTop1++;if(a<3)techTop3++;if(b<3)aiTop3++;if(c<3)semanticTop3++;
 }
 return {trials,labels:groups.length,testedLabels:testedLabels.size,techTop1,aiTop1,techTop3,aiTop3,semanticTop1,semanticTop3};
}
