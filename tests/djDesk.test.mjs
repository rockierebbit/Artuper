import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const path=await mkdtemp(join(tmpdir(),'artuper-dj-')),file=join(path,'test.mjs');
await build({stdin:{contents:`export * from './src/djResearch'; export * from './src/contactTracker'; export * from './src/labelPitch'; export {findOutreach} from './src/outreachDirectory'; export {rankDemoPack} from './src/demoPackRanking'; export {classifyEvidence} from './src/liveLabelResearch';`,resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',outfile:file});
const {djLead,djSource,djQueries,djPitch,djWarnings,blankDJNotes,findOutreach,rankDemoPack,blankNotes,pitchWarnings,createPitch,classifyEvidence,readTracker,logSubmission,addContactEvent,followupDue,latestOutcome,gmailSearch,trackerCsv,notesKey,saveLocal,loadLocal}=await import(pathToFileURL(file));
await rm(path,{recursive:true,force:true});
const storage=new Map();globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};
const c={artist:'Artist X',bio:'',playlist:'https://soundcloud.com/test/sets/demo',unreleased:true,tracks:[{title:'One',style:'Acid Techno / Hard Trance / Cinematic Techno',confirmed:true,bpm:140,link:'https://soundcloud.com/test/one'},{title:'Two',style:'Acid Techno',confirmed:true,bpm:145}]};
const entry=(kind,name)=>findOutreach(kind,'',false).find(r=>r.entry.name===name).entry;
test('DJ search matrix targets RA, public tracklists and invited music promos; new names remain unverified',()=>{
 const qs=djQueries(c.tracks[0].style);assert.equal(qs.length,9);assert(qs.some(([,q])=>q.includes('1001tracklists.com')));
 assert(djQueries(c.tracks[0].style,'Example DJ').every(([,q])=>q.includes('Example DJ')));
 const lead=djLead({title:'Example DJ · Artist Profile',url:'https://ra.co/dj/exampledj',snippet:'Acid Techno'},c.tracks[0].style);
 assert.equal(lead.name,'Example DJ');assert.equal(lead.route,'research');assert.deepEqual(lead.relatedStyles,['Acid Techno']);assert.equal(lead.exactStyles.length,0);
 assert.equal(djLead({title:'A Track',url:'https://beatport.com/track/one/1',snippet:'Acid Techno'},'Acid Techno'),null);
});
test('promo email candidate excludes booking address and closed promo; Instagram profile not post',()=>{
 const h={title:'Example DJ official promo form',url:'https://example.com/promo',snippet:'Send music promos to promo@example.com. Booking booking@example.com.'};
 assert.equal(djSource(h).contact.value,'promo@example.com');
 assert.equal(djSource({...h,snippet:'We are not accepting music submissions. Contact booking@example.com.'}).contact,undefined);
 assert.equal(djSource({title:'Example',url:'https://instagram.com/p/abc/',snippet:''}).contact,undefined);
 assert.equal(djSource({title:'Example',url:'https://instagram.com/example.dj/',snippet:''}).contact.value,'https://instagram.com/example.dj/');
});
test('DJ pitch is one matched track, no unsupported listening claim, and requires verified source and rights',()=>{
 const e=entry('DJ','The Dark Arch (T.D.A)'),n=blankDJNotes(),p=djPitch(c,n,e);
 assert.match(p.body,/Artist X/);assert.match(p.body,/test\/one/);assert.doesNotMatch(p.body,/sets\/demo|been following|listened to your/);
 assert(djWarnings(c,n,e).length>=3);
 const valid={...n,permission:true,finished:true,confirmed:true,destination:e.url,source:e.evidenceUrl};
 assert.equal(djWarnings(c,valid,e).length,0);
 assert(djWarnings(c,{...valid,index:1},e).some(x=>x.includes('individual')));
 assert(djWarnings(c,{...valid,destination:'https://instagram.com/p/abcd/'},e).some(x=>x.includes('identity')));
});
test('closed label and Oneiros explicit individual links + bio prevent incorrectly ready submission',()=>{
 const n={...blankNotes(),routeChecked:true,contactType:'form',contactValue:'https://example.com',contactSource:'https://example.com'};
 assert(pitchWarnings(c,n,entry('Label','Skylab Music')).some(x=>x.includes('closed')));
 const o=entry('Label','Oneiros Records');assert(pitchWarnings(c,n,o).some(x=>x.includes('biography')));assert(pitchWarnings(c,n,o).some(x=>x.includes('separate')));assert.doesNotMatch(createPitch(c,n,o).body,/sets\/demo/);
 const hit=classifyEvidence(entry('Label','Skylab Music'),{title:'Demo submissions',url:'https://skylabmusic.com/demos/',snippet:'Demo submissions are temporarily closed. Demos are welcome on our label.'});assert.equal(hit.signal,'possible closure');
});
test('added sources make new DJs and label leads discoverable for acid / hard trance hybrid',()=>{
 const d=findOutreach('DJ','',false),l=findOutreach('Label','',false);
 assert.equal(new Set(d.map(x=>x.entry.name.toLowerCase())).size,d.length);assert.equal(new Set(l.map(x=>x.entry.name.toLowerCase())).size,l.length);
 assert(l.length>=117);assert(d.length>=43);
 const rows=rankDemoPack(c.tracks,'DJ');assert(rows.some(x=>x.entry.name==='KI/KI'&&x.direct>0));assert(rows.some(x=>x.entry.name==='DJ Hussler'));
 assert(rows.some(x=>x.entry.name==='Danny Grunow'));
 console.log('Directory counts:',l.length,'labels;',d.length,'DJs / radio;',rows.length,'DJ matches for test hybrid');
});
test('tracking is idempotent and only shows explicitly allowed followups; responses synchronize old label record',()=>{
 storage.clear();const input={kind:'Label',name:'Example',artist:'Artist X',tracks:['One'],channel:'email',destination:'promo@example.com',source:'https://example.com/promo',subject:'Artist X – One',sentAt:'2026-01-01T10:00:00Z',followupAllowed:true};
 saveLocal(notesKey,{Example:{sentAt:input.sentAt,stage:'sent'}});
 assert(logSubmission(input));assert(logSubmission(input));assert.equal(readTracker().length,1);const row=readTracker()[0];
 assert(followupDue(row,Date.parse('2026-02-01')));assert(!followupDue({...row,followupAllowed:false},Date.parse('2026-02-01')));
 assert.match(decodeURIComponent(gmailSearch(row)),/from:\(promo@example.com\)/);
 assert(addContactEvent(row.id,{kind:'reply',at:'2026-02-01T10:00:00Z',note:'Requested WAV',source:'javascript:bad'}));
 const updated=readTracker()[0];assert.equal(latestOutcome(updated),'reply');assert.equal(updated.events.at(-1).source,undefined);assert.equal(loadLocal(notesKey,{}).Example.stage,'reply');assert(!followupDue(updated));assert.match(trackerCsv([updated]),/Requested WAV/);
 assert(!addContactEvent(row.id,{kind:'followup',at:'2026-02-01',note:''}));
});
