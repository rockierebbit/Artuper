import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const directory=await mkdtemp(join(tmpdir(),'artuper-genre-'));
const file=join(directory,'genre.mjs');
await build({stdin:{contents:`export {inferGenres,rankPredictions,styleSummary,getStyleLabels} from './src/genreInference';`,resolveDir:process.cwd()},bundle:true,format:'esm',platform:'node',outfile:file});
const {inferGenres,rankPredictions,styleSummary,getStyleLabels}=await import(pathToFileURL(file));
await rm(directory,{force:true,recursive:true});
test('hybrid subgenres are retained rather than discarded when excerpts disagree',()=>{
 const labels=['acid techno','hard trance','cinematic techno','other style'];
 const rows=labels.slice(0,3).map(winner=>labels.map(label=>({label,score:label===winner?.55:label==='other style'?.03:.21})));
 const summary=styleSummary(rankPredictions(rows,labels));
 assert.equal(summary.confidence,'tentative');
 assert.deepEqual(new Set(summary.style.split(' / ')),new Set(labels.slice(0,3)));
 assert.equal(summary.candidates.filter(c=>c.votes===1).length,3);
});
test('does not pretend a specific genre when unknown wins',()=>{
 const labels=['techno','trance','other style'];
 const summary=styleSummary(rankPredictions([[{label:'other style',score:.8},{label:'techno',score:.15},{label:'trance',score:.05}]],labels));
 assert.equal(summary.style,'Unclear');
 assert.deepEqual(summary.candidates,[]);
});
test('techno-trance crossovers include all three relevant model labels',()=>{
 const ranked=[{label:'Electronic dance music',score:.9,votes:3,excerpts:3}];
 const sub=[{label:'techno',score:.7,votes:2,excerpts:3},{label:'trance',score:.3,votes:1,excerpts:3}];
 const labels=getStyleLabels(ranked,sub);
 for(const label of ['acid techno','hard trance','cinematic techno'])assert(labels.includes(label));
 assert(labels.length<=32);
});
test('inference emits real partial results before mood and preserves multiple subgenres',async()=>{
 const parts=[],calls=[];
 const excerpts=[new Float32Array([0]),new Float32Array([1]),new Float32Array([2])];
 const mock=async(samples,labels)=>{
   calls.push(labels);
   const winner=labels.includes('Electronic dance music')?'Electronic dance music':labels.includes('cinematic techno')?['acid techno','hard trance','cinematic techno'][samples[0]]:labels.includes('techno')?(samples[0]===1?'trance':'techno'):'dark';
   return labels.map(label=>({label,score:label===winner?.7:label==='other style'||label==='Other music'?.0001:.01}));
 };
 const result=await inferGenres(excerpts,mock,()=>{},tags=>parts.push(tags));
 assert(parts.some(t=>t.stage==='family'));
 assert(parts.some(t=>t.style.includes('hard trance')));
 assert.equal(result.stage,'complete');
 assert.equal(result.mood,'dark');
 assert.equal(new Set(result.style.split(' / ')).size,3);
 assert(calls.every(labels=>labels.length<=32));
});
test('no samples means no fabricated tags',async()=>{
 const result=await inferGenres([],()=>{throw new Error('must not classify silence')},()=>{},()=>{});
 assert.equal(result.style,'Unclear');
});
