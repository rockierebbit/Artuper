import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const dir=await mkdtemp(join(tmpdir(),'artuper-context-')),file=join(dir,'test.mjs');
await build({stdin:{contents:"export * from './src/contextualVibe';export * from './src/semanticAudio';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',outfile:file});
const {rankContextualLabels,benchmarkContextual,packVector,CLAP_MODEL}=await import(pathToFileURL(file));await rm(dir,{recursive:true,force:true});
function profile(group,id){const a=new Float32Array(512);a[0]=6;a[group]=2;a[40+id]=.15;return {version:1,active:true,bpm:145,tempoReliable:true,bands:[65,25,10],dynamicRange:10,contrast:.5,duration:200,semantic:{model:CLAP_MODEL,windows:[{start:0,purpose:'track',vector:packVector(a)}]}};}
const ref=(label,group,id,extra={})=>({id:String(id),label,artist:'Artist '+id,title:'Release '+id,url:'https://example.test/track/'+id,released:'2026-03-01',profile:profile(group,id),...extra});
const corpus=()=>['A','B','C','D'].flatMap((label,g)=>Array.from({length:4},(_,i)=>ref(label,g+1,g*10+i,{released:'2026-0'+(i+1)+'-01'})));
test('removing the common background preserves discriminating audio patterns; single artist not ranked',()=>{
 const rows=[...corpus(),ref('Single',1,80),ref('Single',1,81,{artist:'Artist 80'}),ref('Ancient',1,90,{released:'2020-01-01'}),ref('Ancient',1,91,{released:'2020-01-01'})];
 const ranked=rankContextualLabels(profile(1,99),rows,Date.parse('2026-12-28'),false);assert.equal(ranked.find(v=>v.rank===1).label,'A');assert.equal(ranked.find(v=>v.label==='Single').rank,null);assert.equal(ranked.find(v=>v.label==='Single').artists,1);
 const current=rankContextualLabels(profile(1,99),rows,Date.parse('2026-12-28'),true);assert(!current.some(r=>r.label==='Ancient'));assert.equal(current.find(r=>r.label==='A').recentArtists,4);
});
test('query fingerprint duplicates are excluded rather than inflating similarity',()=>{const r=ref('Duplicate',1,90);const results=rankContextualLabels(r.profile,[...corpus(),r]);assert(!results.some(x=>x.label==='Duplicate'));});
test('strict artist-group separated trial uses consistent candidate cohort and reports chronological limit',()=>{
 const refs=corpus(),artist=benchmarkContextual(refs),time=benchmarkContextual(refs,true);assert.equal(artist.trials,16);assert.equal(artist.contextTop1,16);assert.equal(time.trials,8);assert.equal(time.contextTop1,8);assert(time.candidateMean>=3);assert(artist.contextTop3<=artist.trials);assert(time.rawTop3<=time.trials);
 const allSameDate=refs.map(r=>({...r,released:'2026-01-01'}));assert.equal(benchmarkContextual(allSameDate,true).trials,0);
 const overlap=refs.map((r,i)=>({...r,artist:'Shared Artist, Collaborator '+i}));assert.equal(benchmarkContextual(overlap).trials,0);
});
test('transitive artist group and missing provenance cannot qualify as recent multi-artist evidence',()=>{
 const rows=[...corpus(),ref('Connected',1,80,{artist:'X & Y'}),ref('Connected',1,81,{artist:'Y & Z'}),ref('Connected',1,82,{artist:'Z & W'}),ref('NoSource',1,83,{url:''}),ref('NoSource',1,84,{url:''})];
 const ranked=rankContextualLabels(profile(1,99),rows,Date.parse('2026-12-28'));assert.equal(ranked.find(r=>r.label==='Connected').artists,1);assert.equal(ranked.find(r=>r.label==='Connected').rank,null);assert.equal(ranked.find(r=>r.label==='NoSource').recent,0);
 const current=rankContextualLabels(profile(1,99),rows,Date.parse('2026-12-28'),true);assert(!current.some(r=>r.label==='NoSource'));
});
