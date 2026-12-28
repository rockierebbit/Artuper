import {creditedArtists,labelKey,catalogueSimilarity,type AcousticReference,type AcousticProfile} from './acousticMatch';
import {CLAP_DIM,unpackVector,validSemantic,semanticComparison} from './semanticAudio';
import {referenceIdentity} from './libraryImport';

// A development retrieval model; no learned label weights or acceptance probabilities.
// Remove the dominant library-wide CLAP direction, then compare multiple sections.
// An artist group contributes once, regardless of how many tracks it has in the library.
type Vector=Float32Array;
type Example={ref:AcousticReference;vectors:Vector[];credits:Set<string>};
const mean=(values:readonly number[])=>values.reduce((s,n)=>s+n,0)/Math.max(1,values.length);
const identity=(r:AcousticReference)=>referenceIdentity(r.label,r.artist??'',r.title);
const isRecent=(ref:AcousticReference,now:number)=>{const d=Date.parse(ref.released??'');return /^https:\/\//.test(ref.url)&&Number.isFinite(d)&&d<=now&&now-d<=730*86400000;};
const windows=(p:AcousticProfile|undefined)=>p?.active&&validSemantic(p.semantic)?p.semantic.windows.filter(w=>w.purpose==='track').map(w=>unpackVector(w.vector)!):[];
const bank=(refs:readonly AcousticReference[])=>{
 const unique=new Map<string,Example>();
 for(const r of refs){const vectors=windows(r.profile),credits=new Set(creditedArtists(r));if(vectors.length&&credits.size)unique.set(identity(r),{ref:r,vectors,credits});}
 return [...unique.values()];
};
/** Connected collaborations must be treated as correlated, including transitive overlaps. */
function creditGroups<T extends {credits:Set<string>}>(rows:readonly T[]){
 const groups:{credits:Set<string>;rows:T[]}[]=[];
 for(const row of rows){const next={credits:new Set(row.credits),rows:[row]};for(let i=groups.length-1;i>=0;i--){if([...groups[i].credits].some(a=>next.credits.has(a))){for(const a of groups[i].credits)next.credits.add(a);next.rows.push(...groups[i].rows);groups.splice(i,1);}}groups.push(next);}
 return groups;
}
function dot(a:Vector,b:Vector){let v=0;for(let i=0;i<CLAP_DIM;i++)v+=a[i]*b[i];return Math.max(-1,Math.min(1,v));}
function background(pool:readonly Example[]){
 // Each recording receives equal weight; a longer or more segmented recording does not dominate.
 const v=new Float32Array(CLAP_DIM);for(const r of pool)for(const w of r.vectors)for(let k=0;k<CLAP_DIM;k++)v[k]+=w[k]/(r.vectors.length*pool.length);return v;
}
function centered(vectors:readonly Vector[],mu:Vector){return vectors.flatMap(v=>{const out=v.map((x,k)=>x-mu[k]);let norm=0;for(const x of out)norm+=x*x;return norm>1e-10?[out.map(x=>x/Math.sqrt(norm))]:[];});}
function sections(a:readonly Vector[],b:readonly Vector[]){
 if(!a.length||!b.length)return null;const matrix=a.map(x=>b.map(y=>dot(x,y)));return .5*mean(matrix.map(row=>Math.max(...row)))+.5*mean(b.map((_,j)=>Math.max(...matrix.map(row=>row[j]))));
}
export type ContextualLabel={label:string;contrast:number;rawClap:number;references:number;artists:number;recent:number;recentArtists:number;rank:number|null;rawRank:number|null;consensusRank:number|null;nearest:{reference:AcousticReference;contrast:number}[]};
function scorePool(query:readonly Vector[],pool:readonly Example[],now:number,queryProfile:AcousticProfile):ContextualLabel[]{
 if(query.length===0||pool.length<3)return [];
 const mu=background(pool),q=centered(query,mu);if(!q.length)return [];
 const grouped=new Map<string,{example:Example;contrast:number;raw:number;credits:Set<string>}[]>();
 for(const example of pool){const contrast=sections(q,centered(example.vectors,mu)),raw=semanticComparison(queryProfile.semantic,example.ref.profile.semantic);if(contrast===null||raw===null)continue;const key=labelKey(example.ref.label),rows=grouped.get(key)??[];rows.push({example,contrast,raw,credits:example.credits});grouped.set(key,rows);}
 const results:ContextualLabel[]=[];
 for(const rows of grouped.values()){
  const groups=creditGroups(rows),scores=groups.map(g=>mean(g.rows.map(r=>r.contrast))).sort((a,b)=>b-a);
  // Two nearby independent artist groups support a multi-vibe catalogue; don't use the single best release.
  const recentRows=rows.filter(r=>isRecent(r.example.ref,now));
  results.push({label:rows[0].example.ref.label,contrast:mean(scores.slice(0,2)),rawClap:catalogueSimilarity(rows.map(r=>r.raw))!,references:rows.length,artists:groups.length,recent:recentRows.length,recentArtists:creditGroups(recentRows).length,rank:null,rawRank:null,consensusRank:null,nearest:[...rows].sort((a,b)=>b.contrast-a.contrast).slice(0,3).map(r=>({reference:r.example.ref,contrast:r.contrast}))});
 }
 results.sort((a,b)=>b.contrast-a.contrast||labelKey(a.label).localeCompare(labelKey(b.label)));let rank=0;
 const ranked=results.map(r=>({...r,rank:r.artists>=2?++rank:null})),eligible=ranked.filter(r=>r.rank!==null);
 const raw=[...eligible].sort((a,b)=>b.rawClap-a.rawClap||labelKey(a.label).localeCompare(labelKey(b.label)));
 raw.forEach((r,i)=>{r.rawRank=i+1});
 // Borda rank sum rewards agreement without fitting weights to the development data.
 [...eligible].sort((a,b)=>(a.rank!+a.rawRank!)-(b.rank!+b.rawRank!)||Math.max(a.rank!,a.rawRank!)-Math.max(b.rank!,b.rawRank!)||labelKey(a.label).localeCompare(labelKey(b.label))).forEach((r,i)=>{r.consensusRank=i+1});
 return ranked;
}
/** Reference-derived centering only; no queries are included in the background. */
export function rankContextualLabels(profile:AcousticProfile|undefined,refs:readonly AcousticReference[],now=Date.now(),recentOnly=false){
 const query=windows(profile);if(!query.length||!profile)return [];
 // A pasted duplicate of the query is not independent evidence.
 const queryWindows=new Set(profile?.semantic?.windows.filter(w=>w.purpose==='track').map(w=>w.vector));
 const pool=bank(refs).filter(r=>(!recentOnly||isRecent(r.ref,now))&&!r.ref.profile.semantic?.windows.some(w=>w.purpose==='track'&&queryWindows.has(w.vector)));
 return scorePool(query,pool,now,profile);
}
export type ContextualMetric={trials:number;labels:number;candidateMean:number;randomTop3:number;rawTop1:number;rawTop3:number;contextTop1:number;contextTop3:number;consensusTop1:number;consensusTop3:number;rawMrr:number;contextMrr:number;consensusMrr:number};
/** Same candidate cohort for both strategies. No shared artist group, query, or later releases (temporal mode) in the training pool. */
export function benchmarkContextual(refs:readonly AcousticReference[],chronological=false):ContextualMetric{
 const rows=bank(refs),groups=creditGroups(rows),tested=new Set<string>();
 let trials=0,candidateTotal=0,randomTop3=0,rawTop1=0,rawTop3=0,contextTop1=0,contextTop3=0,consensusTop1=0,consensusTop3=0,rawMrr=0,contextMrr=0,consensusMrr=0;
 for(const query of rows){
  const blocked=groups.find(g=>g.rows.includes(query))!,queryDate=Date.parse(query.ref.released??'');
  if(chronological&&!Number.isFinite(queryDate))continue;
  const queryVectors=new Set(query.ref.profile.semantic?.windows.filter(w=>w.purpose==='track').map(w=>w.vector));
  const pool=rows.filter(r=>!blocked.rows.includes(r)&&!r.ref.profile.semantic?.windows.some(w=>w.purpose==='track'&&queryVectors.has(w.vector))&&(!chronological||Date.parse(r.ref.released??'')<queryDate));
  const byLabel=new Map<string,Example[]>();for(const r of pool){const key=labelKey(r.ref.label);byLabel.set(key,[...(byLabel.get(key)??[]),r]);}
  const expected=labelKey(query.ref.label),eligible=[...byLabel].filter(([,v])=>creditGroups(v).length>=2).map(([k])=>k);
  if(eligible.length<3||!eligible.includes(expected))continue;
  const scores=scorePool(query.vectors,pool,chronological?queryDate:Date.now(),query.ref.profile).filter(r=>r.rank!==null);
  // The baseline is the original rounded CLAP scorer, not an easier bespoke comparator.
  const row=scores.find(r=>labelKey(r.label)===expected);if(!row?.rawRank||!row.rank||!row.consensusRank)continue;
  const a=row.rawRank-1,b=row.rank-1,c=row.consensusRank-1;
  trials++;tested.add(expected);candidateTotal+=scores.length;randomTop3+=Math.min(3/scores.length,1);rawTop1+=Number(a===0);rawTop3+=Number(a<3);rawMrr+=1/(a+1);contextTop1+=Number(b===0);contextTop3+=Number(b<3);contextMrr+=1/(b+1);consensusTop1+=Number(c===0);consensusTop3+=Number(c<3);consensusMrr+=1/(c+1);
 }
 return {trials,labels:tested.size,candidateMean:trials?candidateTotal/trials:0,randomTop3:trials?randomTop3/trials:0,rawTop1,rawTop3,contextTop1,contextTop3,consensusTop1,consensusTop3,rawMrr:trials?rawMrr/trials:0,contextMrr:trials?contextMrr/trials:0,consensusMrr:trials?consensusMrr/trials:0};
}
