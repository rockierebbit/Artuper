import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const temp=await mkdtemp(join(tmpdir(),'artuper-clap-')),file=join(temp,'test.mjs');
await build({stdin:{contents:"export * from './src/semanticAudio'; export * from './src/acousticMatch'; export * from './src/catalogueVibe'; export * from './src/libraryImport'; export * from './src/vibeBenchmark'; export * from './src/radarAssistant'; export * from './src/demoProfileBackup';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',outfile:file});
const {packVector,unpackVector,cosineScore,semanticComparison,validSemantic,CLAP_MODEL,prepareSemanticWindows,acousticComparison,compareLabelAudio,recommendLabelHook,resolveDraft,mergeReference,makeReferenceBackup,importReferenceBackup,benchmarkVibe,creditPlanCalibration,rankRadar,catalogueSeed,exportDemoProfiles,parseDemoProfiles,mergeDemoProfiles}=await import(pathToFileURL(file));
await rm(temp,{recursive:true,force:true});
const vec=(i,noise=0)=>packVector(Float32Array.from({length:512},(_,j)=>j===i?1:j===(i+1)%512?noise:0));
const semantic=(i,hooks=[])=>({model:CLAP_MODEL,windows:[{start:0,purpose:'track',vector:vec(i)},...hooks.map(([start,v])=>({start,purpose:'hook',vector:vec(v)}))]});
const profile=(i=0,n=0)=>({version:1,bpm:145,tempoReliable:true,bands:[65+n,25-n,10],dynamicRange:9,contrast:.5,duration:190,active:true,texture:{spectrum:[.15,.42,.18,.1,.07,.04,.03,.01],flatness:.1,tonalFocus:.25,pulse:.7,transients:.4},semantic:semantic(i)});
const date=new Date(Date.now()-86400000*20).toISOString().slice(0,10);
const ref=(label,i,group)=>({id:label+i,label,artist:'Artist '+label+i,title:'Track '+i,released:date,url:'https://example.test/release/'+i,profile:profile(group,i)});
test('signed byte packing round-trips normalized semantic direction and rejects bad vectors',()=>{const v=vec(3,.3);assert.equal(v.length,684);assert.equal(unpackVector(v).length,512);assert(Math.abs(Math.hypot(...unpackVector(v))-1)<1e-6);assert.equal(cosineScore(v,v),100);assert.equal(cosineScore(vec(3),vec(5)),0);assert.equal(unpackVector('bad'),null);assert.throws(()=>packVector([1,2]));assert.throws(()=>packVector(Array(512).fill(0)));});
test('semantic similarity refuses unknown model, compares multiple audio sections symmetrically',()=>{const a=semantic(1),b=semantic(1);assert.equal(semanticComparison(a,b),100);assert.equal(semanticComparison(a,semantic(2)),0);assert.equal(semanticComparison(a,{...b,model:'other'}),null);assert(!validSemantic({model:CLAP_MODEL,windows:[{start:0,purpose:'hook',vector:vec(2)}]}));});
test('technical duplicates can no longer conceal distinct semantic distances',()=>{const a=profile(1),b=profile(2);assert.equal(acousticComparison(a,a).score,100);const c=acousticComparison(a,b);assert.equal(c.technicalScore,100);assert.equal(c.semanticScore,0);assert.equal(c.score,40);assert.equal(acousticComparison(a,{...b,semantic:undefined}).semanticScore,null);});
test('label ranking and credit readiness require multiple comparable sourced semantic profiles',()=>{const refs=[...Array.from({length:3},(_,i)=>ref('Close',i,1)),...Array.from({length:3},(_,i)=>ref('Far',i,2))];const tracks=[{title:'Demo',style:'Hard Trance',confirmed:true,bpm:145,acoustic:profile(1)}];const labels=['Close','Far'].map(name=>({name,id:name,tags:['Hard Trance'],url:'https://labelradar.com/labels/'+name+'/profile',source:'directory',checkedAt:date}));const ranked=rankRadar('Artist',tracks,labels,[],{},refs,[]);assert.equal(ranked[0].label.name,'Close');assert(ranked[0].vibe.semanticReady);assert(!ranked[1].vibe.semanticReady);assert.equal(compareLabelAudio(profile(1),'Close',refs.slice(0,2)).semanticConfidence,'limited');});
test('label-specific hook chooses an immediate opening that matches reference vibe',()=>{const p={...profile(1),semantic:semantic(1,[[20,2],[60,1],[90,1]])};const clips=[{start:20,end:40,score:99,openingScore:95},{start:60,end:80,score:90,openingScore:93},{start:90,end:110,score:100,openingScore:30}];const r=recommendLabelHook(p,clips,[ref('Close',1,1)]);assert.equal(r.start,60);assert.equal(r.semanticScore,100);assert.equal(r.references,1);});
test('bounded 48k excerpts contain only requested local input; silence rejected',()=>{const sr=16000,s=new Float32Array(sr*40);for(let i=0;i<s.length;i++)s[i]=i%100<10?.2:0;const audio={sampleRate:sr,length:s.length,duration:40,numberOfChannels:1,getChannelData:()=>s};const w=prepareSemanticWindows(audio,[15,35]);assert(w.length>=2&&w.length<=6);assert(w.every(x=>x.samples.length===480000));assert(w.some(x=>x.start===15&&x.purpose==='hook'));assert(!w.some(x=>x.start===35&&x.purpose==='hook'));s.fill(0);assert.deepEqual(prepareSemanticWindows(audio),[]);});
test('file tags match only unambiguous exact artist and titled release and preserve unknown labels as provisional',()=>{const catalog=[...catalogueSeed,{label:'Other label',artist:'Example Artist',title:'Example Track',released:date,genres:['Hard Trance'],bpm:145,url:'https://example.test/track'}];const a=resolveDraft('Example Artist - Example Track (Extended Mix).wav',{},[],catalog);assert.equal(a.label,'Other label');assert.equal(a.source,'catalogue');assert.equal(a.url,'https://example.test/track');const b=resolveDraft('no tags.wav',{artist:'Different Artist',label:'Unknown Label'},[],catalog);assert.equal(b.source,'file-tags');assert.equal(b.url,'');const c=resolveDraft('unknown.wav',{},[],catalog);assert.equal(c.label,'');assert.equal(c.artist,'');});
test('reference backup preserves AI profiles and rejects malformed or unsafe records',()=>{const r=ref('Close',0,1);assert.equal(importReferenceBackup(makeReferenceBackup([r]))[0].profile.semantic.model,CLAP_MODEL);assert.throws(()=>importReferenceBackup(makeReferenceBackup([{...r,url:'javascript:alert(1)'}])));assert.throws(()=>importReferenceBackup(makeReferenceBackup([{...r,profile:{...r.profile,semantic:{model:'bad',windows:[]}}}])));const updated=mergeReference([r],{...r,id:'new',profile:{...r.profile,semantic:undefined}});assert.equal(updated.length,1);assert(updated[0].profile.semantic);});
test('artist-separated benchmark compares technical and CLAP retrieval and does not invent outcomes',()=>{const set=['One','Two','Three','Four'].flatMap((label,j)=>Array.from({length:4},(_,i)=>ref(label,i,j)));const out=benchmarkVibe(set);assert.equal(out.trials,16);assert.equal(out.aiTop1,16);assert(out.techTop1<out.aiTop1);assert.equal(benchmarkVibe(set.slice(0,2)).trials,0);});

test('demo analysis portability keeps private links and ledgers out, preserves existing artist styles and rejects foreign artist',()=>{const c={artist:'KAZAYSKY',bio:'',playlist:'https://example.test/private',unreleased:true,tracks:[{title:'Demo',style:'Acid Techno',confirmed:true,link:'https://example.test/private-track',acoustic:profile(1),radarClips:[{start:20,end:40,score:90,openingScore:95}]}]};const raw=exportDemoProfiles(c);assert(!raw.includes('private'));const d=parseDemoProfiles(raw);const blank={...c,tracks:[{title:'Demo',style:'Hard Trance',confirmed:true,link:'https://example.test/private-track'}]};const merged=mergeDemoProfiles(blank,d);assert.equal(merged.updated,1);assert.equal(merged.campaign.tracks[0].style,'Hard Trance');assert.equal(merged.campaign.tracks[0].link,blank.tracks[0].link);assert(merged.campaign.tracks[0].acoustic.semantic);assert.throws(()=>mergeDemoProfiles({...c,artist:'Another artist'},d));assert.throws(()=>parseDemoProfiles(raw.replace('\"end\": 40','\"end\": 999')));});
test('Beatport track URL tags survive import without claiming catalogue verification',()=>{
 const tags={artist:'Artist',label:'Example',date:'2026-01-01',trackUrl:'https://www.beatport.com/track/example/12345?tracking=foo'};
 const good=resolveDraft('music.mp3',tags,[],[]);assert.equal(good.url,'https://www.beatport.com/track/example/12345');assert.equal(good.source,'file-tags');
 for(const url of ['https://beatport.com.evil.test/track/example/12345','https://user@beatport.com/track/example/12345','http://beatport.com/track/example/12345','https://www.beatport.com/label/example/12345'])assert.equal(resolveDraft('music.mp3',{...tags,trackUrl:url},[],[]).url,'');
});
test('shared collaborators cannot inflate evidence confidence or held-out accuracy',()=>{
 const refs=Array.from({length:3},(_,i)=>({...ref('Close',i,1),artist:'Same Artist, Collaborator '+i}));
 assert.equal(compareLabelAudio(profile(1),'Close',refs).artists,1);
 assert.equal(compareLabelAudio(profile(1),'Close',refs).semanticConfidence,'limited');
 const extra={...ref('Close',3,1),artist:'Independent Artist'};
 assert.equal(compareLabelAudio(profile(1),'Close',[...refs,extra]).semanticConfidence,'multi-reference');
 const set=['One','Two','Three'].flatMap((label,j)=>Array.from({length:4},(_,i)=>({...ref(label,i,j),artist:'Common Artist, '+label+' '+i})));
 assert.equal(benchmarkVibe(set).trials,0);
});

test('bulk credit planning calibration needs sufficient independent holdouts and better than chance retrieval',()=>{
 const small=benchmarkVibe(['A','B','C','D'].flatMap((label,j)=>Array.from({length:4},(_,i)=>ref(label,i,j))));
 assert(!creditPlanCalibration(small).ready);
 const strong={...small,trials:40,testedLabels:6,meanCandidateLabels:6,randomTop1:1/6,randomTop3:.5,techTop1:12,techTop3:24,aiTop1:27,aiTop3:34};
 assert(creditPlanCalibration(strong).ready);
 assert(!creditPlanCalibration({...strong,aiTop1:8,aiTop3:20}).ready);
});

test('explicit measured-profile refresh changes only analysis and preserves artist-entered campaign fields',()=>{
 const old={artist:'KAZAYSKY',playlist:'https://example.test/private',unreleased:true,tracks:[{title:'Demo',style:'Acid Techno',confirmed:true,bpm:142,link:'https://example.test/track',acoustic:profile(1)}]};
 const incoming=parseDemoProfiles(exportDemoProfiles({...old,tracks:[{...old.tracks[0],style:'Hard Trance',bpm:145,acoustic:profile(2)}]}));
 assert.equal(mergeDemoProfiles(old,incoming).updated,0);
 const updated=mergeDemoProfiles(old,incoming,true);
 assert.equal(updated.updated,1);assert.equal(updated.campaign.tracks[0].bpm,142);assert.equal(updated.campaign.tracks[0].style,'Acid Techno');assert.equal(updated.campaign.tracks[0].link,old.tracks[0].link);assert.equal(updated.campaign.tracks[0].confirmed,true);assert.equal(updated.campaign.tracks[0].acoustic.semantic.windows[0].vector,profile(2).semantic.windows[0].vector);
});
