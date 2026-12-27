import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const path=await mkdtemp(join(tmpdir(),'artuper-desk-')),file=join(path,'test.mjs');
await build({stdin:{contents:`export * from './src/labelPitch'; export * from './src/labelRadarResearch'; export {parseResearch,mergeResearch} from './src/labelResearch'; export {findOutreach} from './src/outreachDirectory';`,resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',outfile:file});
const {createPitch,blankNotes,pitchWarnings,labelRules,buildResearchQueries,researchBrief,parseResearch,mergeResearch,findOutreach}=await import(pathToFileURL(file));
await rm(path,{recursive:true,force:true});
const entry=name=>findOutreach('Label','',false).find(r=>r.entry.name===name).entry;
const c={artist:'Artist X',bio:'',playlist:'https://soundcloud.com/test/sets/demo',unreleased:true,tracks:[{title:'One',style:'Acid Techno / Hard Trance',confirmed:true,bpm:140,link:'https://soundcloud.com/test/one'},{title:'Two',style:'Acid Techno',confirmed:true,bpm:145},{title:'Three',style:'Hard Trance',confirmed:true,bpm:140}]};
test('draft never claims personal listening, and keeps actual playlist link',()=>{
 const p=createPitch(c,blankNotes(),entry('HTE Recordings'));assert.match(p.body,/Artist X/);assert.match(p.body,/3 unreleased tracks/);assert.match(p.body,/soundcloud.com\/test\/sets\/demo/);assert.doesNotMatch(p.body,/been following|love your|listened to your/);assert.match(p.body,/HTE Recordings/);
});
test('single upload does not insert playlist; no streaming links respected',()=>{
 const e=entry('Tarabtronic'),p=createPitch(c,blankNotes(),e);assert(labelRules(e).individual);assert.doesNotMatch(p.body,/soundcloud/);assert.match(p.body,/One/);
 const radar=entry('Autektone Records');assert(labelRules(radar).individual);assert.doesNotMatch(createPitch(c,blankNotes(),radar).body,/sets\/demo/);
});
test('exclusive routes, tempo and closed route are warnings before marking ready',()=>{
 assert(pitchWarnings(c,blankNotes(),entry('Volume Berlin Records')).some(s=>s.includes('Exclusive')));
 assert(pitchWarnings(c,blankNotes(),entry('Rewasted Records')).some(s=>s.includes('150')));
 assert(pitchWarnings(c,blankNotes(),entry('KNTXT')).some(s=>s.includes('not been verified')));
});
test('unverified observations excluded; verified artist observation included',()=>{
 const e=entry('HTE Recordings'),note={...blankNotes(),reference:'Example release',referenceUrl:'https://example.com/release',observation:'The breakdown in Example release made me think of my demos.'};
 assert(!createPitch(c,note,e).body.includes(note.observation));
 assert(createPitch(c,{...note,confirmed:true},e).body.includes(note.observation));
});
test('subset draft uses individual link and does not misrepresent the playlist',()=>{
 const n={...blankNotes(),selection:[0]},p=createPitch(c,n,entry('HTE Recordings'));assert.match(p.body,/test\/one/);assert.doesNotMatch(p.body,/sets\/demo/);
 assert(pitchWarnings(c,{...blankNotes(),selection:[1]},entry('HTE Recordings')).some(x=>x.includes('Subset selected')));
});
test('research query matrix includes each style, reference artist and multiple sources',()=>{
 const q=buildResearchQueries('Acid Techno / Hard Trance / Cinematic Techno','KI/KI; T78',2026);
 assert(q.length>=20);assert(q.some(x=>x.source==='Bandcamp'&&x.query.includes('Cinematic Techno')));assert(q.some(x=>x.query.includes('KI/KI')));assert(q.every(x=>new URL(x.url).searchParams.get('q')===x.query));
 assert(researchBrief('Techno','',2026,['Existing']).includes('Existing'));
});
test('imports preserve evidence and reference metadata without granting verified route',()=>{
 const [r]=parseResearch(JSON.stringify([{name:'Test! Records',relatedStyles:['Acid Techno'],url:'https://example.com',evidenceUrl:'https://example.com/release',referenceTitle:'A',referenceArtist:'B',referenceUrl:'https://example.com/release',submissionEvidenceUrl:'javascript:bad',submissionNotes:'Check again',route:'submission'}]),'');
 assert.equal(r.route,'research');assert.equal(r.evidenceUrl,'https://example.com/release');assert.equal(r.importedEvidence.submissionEvidenceUrl,'');
 const [reopened]=parseResearch(JSON.stringify([r]),'');assert.deepEqual(reopened.importedEvidence,r.importedEvidence);
 const other=parseResearch('Test Records\tHard Trance\tAnother release','');const merged=mergeResearch([r],other);assert.equal(merged.length,1);assert.deepEqual(merged[0].relatedStyles,['Acid Techno','Hard Trance']);
});
