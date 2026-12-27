import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {researchFetch} from '../worker/index.js';
const path=await mkdtemp(join(tmpdir(),'artuper-live-')),file=join(path,'test.mjs');
await build({stdin:{contents:`export * from './src/liveLabelResearch'; export * from './src/acousticMatch'; export {findOutreach} from './src/outreachDirectory';`,resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',outfile:file});
const {inferLead,classifyEvidence,evidenceSummary,rankMetadataLabels,makeAcousticProfile,acousticComparison,rankAcousticLabels,findOutreach}=await import(pathToFileURL(file));
await rm(path,{recursive:true,force:true});
const e={name:'Example Records',kind:'Label',route:'research',url:'https://example.com/demos',evidenceUrl:'https://news.example.net/labels',exactStyles:['Acid Techno'],evidence:'',guidance:''};
test('identify catalogue / portal URLs without inventing label name from release',()=>{
 assert.equal(inferLead({url:'https://www.beatport.com/label/example-records/123',title:'Example Records | Beatport',snippet:''}).name,'Example Records');
 assert.equal(inferLead({url:'https://www.labelradar.com/labels/example/portal',title:'Example Records - Demo Submission Portal',snippet:''}).name,'Example Records');
 assert.equal(inferLead({url:'https://www.beatport.com/release/some-track/123',title:'Track title',snippet:'Example Records'}),null);
 assert.equal(inferLead({url:'javascript:alert(1)',title:'Bad',snippet:''}),null);
});
test('public demo role address only on listed domain; third party remains lead',()=>{
 const hit={url:'https://example.com/demos',title:'Example Records demo submission',snippet:'Send demos to demos@example.com. Contact privacy@example.com.'};
 const r=classifyEvidence(e,hit,'2026-12-28');assert.equal(r.signal,'possible open intake');assert.deepEqual(r.emails,['demos@example.com']);
 const third=classifyEvidence(e,{...hit,url:'https://news.example.net/labels'},'2026-12-28');assert.equal(third.source,'unconfirmed site');assert.equal(third.emails.length,0);
 const closed=classifyEvidence(e,{...hit,snippet:'We are not accepting demos. demos@example.com'});assert.equal(closed.signal,'possible closure');assert.equal(closed.emails.length,0);
 assert.match(evidenceSummary([r,closed]),/closure/);
});
test('catalogue score requires explicit sourced style and never claims audio comparison',()=>{
 const row=classifyEvidence(e,{url:'https://www.beatport.com/release/example/8',title:'Example Records track',snippet:'Acid Techno 140 BPM'});
 assert.equal(row.kind,'catalogue');assert.deepEqual(row.genres,['Acid Techno','Techno']);assert.equal(row.bpm,140);
 const ranked=rankMetadataLabels([{style:'Acid Techno',bpm:140}],{[e.name]:[row]});assert.equal(ranked[0].score,100);
 assert.equal(rankMetadataLabels([{style:'Schranz',bpm:140}],{[e.name]:[row]}).length,0);
});
test('acoustic comparison penalizes dissimilar features and excludes silence / ambiguous tempo',()=>{
 const report={bpm:140,confidence:.6,tempoAmbiguous:false,bands:[80,15,5],waveform:[.1,.4,.5,.5,.5,.5],duration:180,rmsDb:-15,dynamicRange:10};
 const a=makeAcousticProfile(report),b=makeAcousticProfile({...report,bpm:170,bands:[25,30,45],dynamicRange:30});
 assert.equal(acousticComparison(a,a).score,100);assert(acousticComparison(a,b).score<60);
 assert.equal(acousticComparison(a,{...a,active:false}),null);
 assert.equal(acousticComparison(a,{...a,tempoReliable:false}).tempoCompared,false);
 const refs=[{id:'one',label:'close',title:'one',url:'',profile:a},{id:'two',label:'far',title:'two',url:'',profile:b}];
 assert.equal(rankAcousticLabels([{acoustic:a}],refs)[0].label,'close');
});
test('worker requires per-session key; passes only controlled search fields; does not return credentials',async()=>{
 const base='https://artuper.com/api/research/search';let calls=0;
 const mock=async(url,init)=>{calls++;assert.equal(url,'https://api.tavily.com/search');assert.equal(init.headers.Authorization,'Bearer tvly-example-key-123');const body=JSON.parse(init.body);assert.deepEqual(body,{query:'acid techno label',search_depth:'basic',max_results:10,include_answer:false,include_raw_content:false,include_images:false});return Response.json({results:[{title:'Valid',url:'https://example.com/label',content:'Source'},{title:'Unsafe',url:'javascript:bad',content:'No'}]});};
 assert.equal((await researchFetch(new Request(base,{method:'POST',body:'{}'}),{},mock)).status,401);assert.equal(calls,0);
 assert.equal((await researchFetch(new Request(base,{method:'POST',headers:{Origin:'https://other.example',Authorization:'Bearer tvly-example-key-123'},body:'{}'}),{},mock)).status,403);
 const r=await researchFetch(new Request(base,{method:'POST',headers:{Origin:'https://artuper.com',Authorization:'Bearer tvly-example-key-123'},body:JSON.stringify({query:'acid techno label',privateLink:'unused'})}),{},mock);
 assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');const result=await r.json();assert.equal(result.results.length,1);assert(!JSON.stringify(result).includes('tvly-'));
});
test('new sourced label records are unique and queryable',()=>{
 const labels=findOutreach('Label','',false);assert.equal(new Set(labels.map(x=>x.entry.name.toLowerCase())).size,labels.length);
 assert(labels.some(x=>x.entry.name==='Aesthetics Records'&&x.entry.route==='submission'));
});
