import {acousticComparison,catalogueSimilarity,labelKey,artistOverlap,creditedArtists,type AcousticReference} from './acousticMatch';
import {referenceIdentity} from './libraryImport';
import {validSemantic} from './semanticAudio';
/** Artist-separated leave-one-out retrieval. Not an A&R acceptance test. */
export function benchmarkVibe(refs:readonly AcousticReference[]){
 const unique=new Map<string,AcousticReference>();
 for(const r of refs)if(creditedArtists(r).length&&validSemantic(r.profile.semantic))unique.set(referenceIdentity(r.label,r.artist??'',r.title),r);
 const rows=[...unique.values()],groups=[...new Set(rows.map(r=>labelKey(r.label)))];
 let trials=0,techTop1=0,aiTop1=0,techTop3=0,aiTop3=0,semanticTop1=0,semanticTop3=0,randomTop1=0,randomTop3=0,candidateTotal=0;const testedLabels=new Set<string>();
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
  const a=rank('tech'),b=rank('ai'),c=rank('semantic');trials++;candidateTotal+=candidates.length;randomTop1+=1/candidates.length;randomTop3+=Math.min(3/candidates.length,1);testedLabels.add(expected);if(a===0)techTop1++;if(b===0)aiTop1++;if(c===0)semanticTop1++;if(a<3)techTop3++;if(b<3)aiTop3++;if(c<3)semanticTop3++;
 }
 return {trials,labels:groups.length,testedLabels:testedLabels.size,techTop1,aiTop1,techTop3,aiTop3,semanticTop1,semanticTop3,randomTop1:trials?randomTop1/trials:0,randomTop3:trials?randomTop3/trials:0,meanCandidateLabels:trials?candidateTotal/trials:0};
}

/** Conservative product rule for bulk LOCAL planning, not a statistically established acceptance threshold. */
export function creditPlanCalibration(b:ReturnType<typeof benchmarkVibe>){
 const enough=b.trials>=30&&b.testedLabels>=5&&b.meanCandidateLabels>=5;
 const top3=b.trials?b.aiTop3/b.trials:0,top1=b.trials?b.aiTop1/b.trials:0;
 const discriminates=top3>=.60&&top3>=b.randomTop3+.15&&top1>=b.randomTop1+.10&&b.aiTop1>=b.techTop1&&b.aiTop3>=b.techTop3;
 return {ready:enough&&discriminates,enough,discriminates,reason:!enough?'Not enough independent catalogue holdouts for a bulk plan.':!discriminates?'Catalogue retrieval does not yet separate labels reliably enough for a bulk plan.':'Catalogue holdout screening passed; manual audition and intake review still required.'};
}
