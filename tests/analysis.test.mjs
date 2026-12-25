import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const directory=await mkdtemp(join(tmpdir(),'artuper-analysis-'));
const file=join(directory,'analysis.mjs');
await build({stdin:{contents:`export {estimateTempoFromOnsets} from './src/tempo'; export {chooseExcerptStarts,labelResearchStyle} from './src/analysisEvidence'; export {findOutreach} from './src/outreachDirectory'; export {makeLabelCsv} from './src/labelExport';`,resolveDir:process.cwd()},bundle:true,format:'esm',platform:'node',outfile:file});
const {estimateTempoFromOnsets,chooseExcerptStarts,labelResearchStyle,findOutreach,makeLabelCsv}=await import(pathToFileURL(file));
await rm(directory,{force:true,recursive:true});

// Numerical onset-strength test fixtures (no rendered or sourced audio).
function pulses(bpm,seconds=72,rate=100,gap=false) {
  const period=60/bpm;
  return Array.from({length:seconds*rate},(_,i)=>{
    const time=i/rate;
    if(gap && time>=24 && time<48)return 0;
    const distance=Math.abs(time-Math.round(time/period)*period);
    return Math.exp(-((distance/0.019)**2));
  });
}
for(const bpm of [78,128,140,150,155,172]){
  test('recovers '+bpm+' BPM from periodic onset strengths',()=>{
    const result=estimateTempoFromOnsets(pulses(bpm),100);
    assert(Math.abs(result.bpm-bpm)<=1,JSON.stringify(result));
    assert(result.confidence>0.6);
  });
}
test('retains the half-time option and ignores a silent break',()=>{
  const result=estimateTempoFromOnsets(pulses(150,72,100,true),100);
  assert.equal(result.bpm,150);
  assert(result.tempoCandidates.some(t=>Math.abs(t.bpm-75)<=1));
  assert.equal(result.tempoAmbiguous,true);
});
test('does not assign a tempo to silence or very short input',()=>{
  assert.equal(estimateTempoFromOnsets(Array(2400).fill(0),100).bpm,null);
  assert.equal(estimateTempoFromOnsets(pulses(150,5),100).bpm,null);
});
test('excerpts are distributed and avoid silent intro/interlude/outro',()=>{
  const levels=Array.from({length:120},(_,i)=>i>=10&&i<35||i>=42&&i<77||i>=85&&i<110?0.25:0);
  const starts=chooseExcerptStarts(levels,120);
  assert.equal(starts.length,3);
  assert(starts.every((start,i)=>i===0||start-starts[i-1]>=10));
  assert(starts.every(start=>levels.slice(start,start+10).filter(v=>v>0).length>=8));
});
test('short tracks get one bounded excerpt; long silence none',()=>{
  assert.deepEqual(chooseExcerptStarts([0.3,0.2],2),[0]);
  assert.deepEqual(chooseExcerptStarts(Array(70).fill(0),70),[]);
});
test('research uses confirmed style first; unclear model candidates remain research leads',()=>{
  assert.equal(labelResearchStyle('Hard Trance','Techno',[{label:'Neo Rave'}]),'Hard Trance');
  assert.equal(labelResearchStyle(undefined,'Unclear',[{label:'Neo Rave'},{label:'Hard Techno'}]),'Neo Rave / Hard Techno');
});
test('adjacent toggle excludes related style matches; every ranked label has matching evidence',()=>{
  const broad=findOutreach('Label','Hard Techno',false,true);
  const narrow=findOutreach('Label','Hard Techno',false,false);
  assert(broad.length>narrow.length);
  assert(narrow.every(r=>r.match!==1));
  assert(broad.filter(r=>r.match===1||r.match===3).every(r=>r.matchedTag&&r.matchBasis!=='unranked'));
});
test('exports all matching labels, source links and protects imported spreadsheet cells',()=>{
  const rows=findOutreach('Label','Hard Techno',false);
  const exported=makeLabelCsv(rows,'Hard Techno');
  assert(exported.includes('Matched catalogue tag'));
  assert(exported.includes('Hardtool Vision'));
  assert(exported.includes('https://hardtoolvision.com/'));
  const risky={...rows[0],entry:{...rows[0].entry,name:'=HYPERLINK("bad")'}};
  assert(makeLabelCsv([risky],'Hard Techno').includes("'=HYPERLINK"));
});
