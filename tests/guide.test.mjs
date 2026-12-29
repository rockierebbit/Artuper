import test from 'node:test';import assert from 'node:assert/strict';import {build} from 'esbuild';
const out=await build({stdin:{contents:"export * from './src/guideFlow';export {labelRules} from './src/labelPitch'",resolveDir:process.cwd()},bundle:true,format:'esm',platform:'node',write:false,loader:{'.wasm':'empty'}});
const m=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].contents).toString('base64'));
const track=(title,link='')=>({title,bpm:142,waveform:[],duration:300,link});
const base={...m.blankGuide(),artist:'KAZAYSKY',styles:['Acid Techno','Hard Trance','Cinematic Techno'],tracks:[track('One','https://soundcloud.com/a/one/s-1'),track('Two','https://soundcloud.com/a/two/s-2'),track('Three')]};
test('guide lists only actionable labels, best style fit first',()=>{
 const rows=m.guideLabels(base);
 assert.equal(rows[0].entry.name,'Syko Records');
 assert(rows.every(r=>r.entry.route==='submission'&&r.fit!=='loose'&&r.entry.intakeStatus!=='closed'));
 const single=m.guideLabels({...base,tracks:[base.tracks[0]]});
 assert(single.every(r=>m.labelRules(r.entry).min===1));
});
test('every guided message names the artist and lead track and only uses supplied links',()=>{
 for(const {entry} of m.guideLabels(base)){
  const d=m.guideMessage(base,entry);
  assert(d.body.includes('KAZAYSKY')&&d.body.includes('One'),entry.name);
  assert((d.body.match(/https?:\/\/\S+/g)??[]).every(u=>u.startsWith('https://soundcloud.com/a/')),entry.name);
  assert.equal(new Set(d.body.match(/https?:\/\/\S+/g)??[]).size,(d.body.match(/https?:\/\/\S+/g)??[]).length,entry.name);
  if(m.oneAtATime(entry))assert(!d.body.includes('two/s-2'),entry.name);
  assert(m.openTarget(base,entry,d.subject,d.body).url.startsWith('https://'),entry.name);
 }
});
test('missing and malformed links are explained in plain words',()=>{
 const syko=m.guideLabels(base).filter(r=>r.entry.name==='Syko Records').map(r=>r.entry);
 assert.equal(m.linkProblem(base,syko),'');
 assert.match(m.linkProblem({...base,lead:2},syko),/Three/);
 assert.match(m.linkProblem({...base,tracks:[track('One','soundcloud')]},syko),/https/);
});

test('several tracks are pitched together where allowed and one at a time where required',()=>{
 const state={...base,playlist:'https://soundcloud.com/a/sets/pack/s-9'},rows=m.guideLabels(state);
 const by=n=>rows.find(r=>r.entry.name===n).entry;
 const syko=m.guideMessage(state,by('Syko Records')).body;
 assert.match(syko,/three finished, unreleased tracks/);assert(syko.includes('sets/pack')&&syko.includes('one/s-1'));
 for(const {entry} of rows.filter(r=>m.oneAtATime(r.entry))){
  const body=m.guideMessage(state,entry).body;
  assert(!body.includes('sets/pack')&&!body.includes('two/s-2'),entry.name);assert.match(body,/two more finished tracks/);
  assert.deepEqual(m.trackOrder(state,entry),[0]);
 }
 assert(m.oneAtATime(by('OBSCUUR')));
 const oneiros=m.guideMessage(state,by('Oneiros Records')).body;assert(oneiros.includes('one/s-1')&&oneiros.includes('two/s-2'));
 assert.match(m.linkProblem({...state,playlist:'mój set'},[by('Syko Records')]),/playlist/);
 const noExtra={...base,tracks:[base.tracks[0],track('Two'),track('Three')]};
 assert.match(m.guideMessage(noExtra,by('Syko Records')).body,/two more finished tracks/);
});
