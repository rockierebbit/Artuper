import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const dir=await mkdtemp(join(tmpdir(),'artuper-source-')),file=join(dir,'test.mjs');
await build({stdin:{contents:"export * from './src/labelSoundResearch';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',outfile:file});
const {sourceCorroboration,crossCheckedReferences,releaseIsUnmeasured,releaseClaims,soundResearch}=await import(pathToFileURL(file));await rm(dir,{recursive:true,force:true});
const ref=(label,artist,title)=>({label,artist,title,profile:{active:true,semantic:{}}});
test('release family attribution matches reversed credits and extended mix, not another label or remix',()=>{
 const r=ref('EXTATIC Records','Space 92, Maddix','Rolling (Extended Mix)');
 assert.equal(sourceCorroboration(r).status,'release family corroborated');
 assert.equal(sourceCorroboration({...r,label:'KNTXT'}).status,'not cross-checked');
 assert.equal(sourceCorroboration({...r,title:'Rolling (Other Artist Remix)'}).status,'not cross-checked');
 assert.equal(sourceCorroboration({...r,artist:'Maddix'}).status,'not cross-checked');
});
test('imprint conflict excluded, packages and curation do not establish attribution',()=>{
 const conflict=ref('KNTXT','Charlotte de Witte, Avalon, GMS','How You Move (Age of Acid Remix)');
 assert.equal(sourceCorroboration(conflict).status,'imprint conflict');
 assert.equal(sourceCorroboration(conflict).claim.imprint,'RPM');
 assert.equal(sourceCorroboration(ref('KNTXT','SAMOH','Changing Worlds EP')).status,'not cross-checked');
 assert.deepEqual(crossCheckedReferences([conflict,ref('Armada Music','Random Artist','Anything')]),[]);
});
test('research queue contains unmeasured release families, not EPs or other imprints',()=>{
 const r=ref('EXTATIC Records','Maddix, Space 92','Rolling (Original Mix)');
 const rolling=releaseClaims(r.label).find(c=>c.title==='Rolling');
 assert.equal(releaseIsUnmeasured(r.label,rolling,[r]),false);
 assert.equal(releaseIsUnmeasured(r.label,rolling,[]),true);
 assert.equal(releaseIsUnmeasured('KNTXT',releaseClaims('KNTXT').find(c=>c.scope==='package'),[]),false);
 assert(soundResearch.every(r=>r.sources.every(s=>s.url.startsWith('https://'))));
});
