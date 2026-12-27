import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
let bundle=await build({stdin:{contents:"export {outreachDirectory,findOutreach} from './src/outreachDirectory'; export * from './src/labelIntelligence'; export {makeLabelCsv} from './src/labelExport';",resolveDir:process.cwd()},bundle:true,format:'esm',platform:'node',write:false});
const {outreachDirectory,findOutreach,labelProfile,sortContactRows,makeLabelCsv}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const query='Acid Techno / Hard Trance / Cinematic Techno';
test('hybrid labels retain acid/trance crossover but exclude irrelevant breaks-only labels',()=>{
 const rows=findOutreach('Label',query,false,true);
 assert(rows.some(r=>r.entry.name==='club slash'&&r.match===3));
 assert(rows.some(r=>r.entry.name==='Kurai Records'&&r.match===3));
 assert(rows.some(r=>r.entry.name==='Outburst Records'&&r.match===3));
 assert(!rows.some(r=>r.entry.name==='Morphosis Records'));
 assert(!rows.some(r=>r.entry.name==='Pure Breaks'));
 assert(rows.length<outreachDirectory.filter(r=>r.kind==='Label').length);
});
test('prestige is a separate stable sort and keeps unknown evidence after rated labels',()=>{
 const original=findOutreach('Label',query,false,true);
 const sorted=sortContactRows(original,'prestige');
 assert.equal(sorted[0].entry.name,'Drumcode');
 assert.equal(sorted.length,original.length);
 assert.equal(sorted[0].match,original.find(r=>r.entry.name==='Drumcode').match);
 assert.deepEqual(sortContactRows(original,'fit'),original);
 const index=sorted.findIndex(r=>!labelProfile(r.entry)||labelProfile(r.entry).tier==='Not assessed');
 assert(index>0);
 assert(sorted.slice(index).every(r=>!labelProfile(r.entry)||labelProfile(r.entry).tier==='Not assessed'));
});
test('label export includes benefits, caveats, prestige and source; open route filter remains separate',()=>{
 const results=findOutreach('Label',query,false,true);
 assert(makeLabelCsv(results,query).includes('Documented benefits / activity'));
 assert(makeLabelCsv(results,query).includes('https://obscuur.io/about'));
 assert.equal(results.find(r=>r.entry.name==='EXTATIC Records').entry.route,'research');
 assert(!findOutreach('Label',query,true,true).some(r=>r.entry.name==='Drumcode'));
 assert(labelProfile(results.find(r=>r.entry.name==='Rewasted Records').entry).caution.includes('150+ BPM'));
});
