import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const dir=await mkdtemp(join(tmpdir(),'artuper-corpus-')),file=join(dir,'test.mjs');
await build({stdin:{contents:"export * from './src/catalogueCorpus';export * from './src/catalogueVibe';export * from './src/labelSoundResearch';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',outfile:file});
const {catalogueCorpus,catalogueSeed,catalogueProfile,catalogueFamily,catalogueWeights,mergeCatalogueReferences,matchCatalogue,catalogueAcquisitionQueue,sourceCorroboration}=await import(pathToFileURL(file));await rm(dir,{recursive:true,force:true});
const now=Date.parse('2026-12-28T12:00:00Z');
const sample=(artist,title,date,genres=['Hard Trance'])=>({label:'Test',artist,title,released:date,genres,bpm:145,url:'https://example.test/record'});
test('expanded corpus includes 500+ sourced dated records, no future releases, with separate RPM imprint',()=>{
 assert(catalogueCorpus.length>500);
 assert(catalogueCorpus.every(r=>new URL(r.url).protocol==='https:'&&Date.parse(r.released)<=now&&r.genres.length&&r.artist&&r.title));
 const all=mergeCatalogueReferences(catalogueSeed),keys=new Set(all.map(r=>catalogueFamily(r.label,r.artist,r.title)));
 assert.equal(keys.size,all.length);
 assert(catalogueProfile('EXTATIC Records',all,now).count>=20);
 assert(catalogueProfile('TAKEOFF',all,now).count>=20);
 assert(catalogueProfile('KNTXT RPM',all,now).count>=20);
 assert(!all.some(r=>r.label==='KNTXT'&&r.title.includes('Haunted House')));
 assert.equal(sourceCorroboration({label:'KNTXT',artist:'Waio, Acid Asian',title:'Haunted House (feat. WAIO)'}).status,'imprint conflict');
});
test('release family normalization deduplicates reordered credits, mix versions and later reissues, not another remix',()=>{
 const a=sample('A, B','Tune (Original Mix)','2026-08-01'),b=sample('B, A','Tune (Extended Mix)','2026-12-01'),c=sample('A, B','Tune (DJ R Remix)','2026-12-01');
 const rows=mergeCatalogueReferences([b,c,a]);assert.equal(rows.length,2);assert(rows.some(r=>r.released===a.released));
});
test('same-day compilation and repeated artist cannot overwhelm independent artist days',()=>{
 const batch=Array.from({length:20},(_,i)=>sample('Producer A','Same Day '+i,'2026-12-05',['Psy-Trance']));
 const independent=Array.from({length:4},(_,i)=>sample('Other '+i,'Other song '+i,'2026-12-0'+(i+1)));
 const weights=catalogueWeights([...batch,...independent],now);
 assert(weights.slice(0,20).reduce((a,b)=>a+b,0)<weights.slice(20).reduce((a,b)=>a+b,0));
 const fit=matchCatalogue('Test',[{name:'Hard Trance',weight:100}],145,[...batch,...independent],now);
 assert(fit.genreCoverage>.7);
 assert(fit.score>75);
});
test('queue excludes measured families and prioritizes distinct artist groups and dates',()=>{
 const selected=sample('A','Tune','2026-12-22'),same=sample('A','Other','2026-12-22'),b=sample('B','Different','2026-12-01'),c=sample('C','Other New','2026-11-01');
 const measured=[{...selected,profile:{active:true,semantic:{}}}];
 const queue=catalogueAcquisitionQueue('Test',[selected,same,b,c],measured,2,now);
 assert.deepEqual(queue.map(r=>r.artist),['B','C']);
});
