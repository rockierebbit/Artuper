import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const bundle=await build({entryPoints:['src/weightedMatch.ts'],bundle:true,format:'esm',platform:'node',write:false});
const {weightedMatch,compareWeighted,describeMatch,orderedStyles,rankTrial}=
  await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const entry=(...exactStyles)=>({exactStyles});
const peak='Peak Time Techno',trance='Tech Trance';
const demo=(style,extra={})=>({style,confirmed:true,title:'Test',...extra});
const audio={artists:2,contrast:1,rank:1,nearest:[]};
const dual=demo(peak+' / '+trance);
const row=(name,match=3,genreConflict=false)=>({name,hit:{match},fit:{metadata:{genreConflict}}});

test('first style decides between otherwise comparable direct catalogues',()=>{
 const x=entry(peak),y=entry(trance);
 const bestFor=t=>[x,y].sort((a,b)=>compareWeighted(weightedMatch(t,a),weightedMatch(t,b)))[0];
 assert.equal(bestFor(dual),x);
 assert.equal(bestFor(demo(trance+' / Psytechno / '+peak)),y);
});
test('aliases, duplicate styles and repeated punctuation cannot create extra votes',()=>{
 assert.deepEqual(orderedStyles('Peak Time / Driving Techno, Tech Trance | Driving Techno'),['peaktimetechno','techtrance']);
 assert.deepEqual(orderedStyles('Acid Techno / Acid Techno'),['acidtechno']);
 assert.deepEqual(orderedStyles(''),[]);
 assert.equal(weightedMatch(demo('Acid / Acid Techno'),entry('Acid Techno')).values.secondary,null);
});
test('the four budgets are 50, 30, 10 and 10 with neutral missing signals',()=>{
 const d={...dual,bpm:142,acoustic:{active:true}};
 const perfect=weightedMatch(d,entry(peak,trance),audio,142);
 assert.equal(perfect.coverage,100);
 assert.equal(perfect.score,50);
 assert.equal(perfect.score-weightedMatch(d,entry(peak,trance),{...audio,contrast:-1},142).score,50);
 assert.equal(weightedMatch(d,entry(peak),undefined,142).score-weightedMatch(d,entry(peak),undefined,166).score,10);
 assert.equal(weightedMatch(demo('Tech Trance'),entry(trance)).score,15);
 assert.equal(weightedMatch(demo('Tech Trance'),entry('Folk')).score,-15);
 assert.equal(weightedMatch(dual,entry(peak,trance)).score,20);
 assert.equal(weightedMatch(dual,entry(peak)).score,10);
});
test('only independent, ranked audio contributes and no active demo means no audio evidence',()=>{
 const d={...dual,acoustic:{active:true}};
 for(const x of [{...audio,rank:null},{...audio,artists:1},{...audio,contrast:NaN},undefined]){
   const w=weightedMatch(d,entry(peak),x);
   assert.equal(w.values.audio,null);assert.equal(w.coverage,40);
   assert.match(describeMatch(w),/No independent audio/);
 }
 assert.equal(weightedMatch(dual,entry(peak),audio).values.audio,null);
 assert.equal(weightedMatch(d,entry(peak),{...audio,votes:[{row:{contrast:1}},{row:{contrast:-1}}]}).values.audio,.5);
});
test('unreliable BPM and missing pulse data are not inferred',()=>{
 const d=demo('Acid Techno',{acoustic:{active:true,tempoReliable:false,bpm:142}});
 assert.equal(weightedMatch(d,entry(peak),audio,142).values.rhythm,null);
 const profile={active:true,contrast:.35,texture:{pulse:.5,transients:.4}};
 const nearest=[{reference:{profile}}];
 const w=weightedMatch({...d,acoustic:profile},entry(peak),{...audio,nearest});
 assert.equal(w.values.rhythm,1);
});
test('disabled and single-genre trials preserve the baseline even when one tempo matches',()=>{
 const base=[row('A'),row('B')];
 const off=rankTrial(base,false,()=>assert.fail('disabled scoring'));
 const one=rankTrial(base,true,r=>weightedMatch(demo(peak,{bpm:140}),entry(peak),undefined,r.name==='A'?170:140));
 for(const result of [off,one]){
  assert.equal(result.applied,false);assert.deepEqual(result.rows.map(r=>r.name),['A','B']);
 }
});
test('ranking keeps direct matches first, marks conflicts last and never adds new contacts',()=>{
 const base=[row('A'),row('B',1),row('C',3,true),row('D')];
 const out=rankTrial(base,true,r=>weightedMatch(dual,entry(r.name==='A'?trance:peak)));
 assert.equal(out.applied,true);
 assert.deepEqual(out.rows.map(r=>r.original),[4,1,2,3]);
 assert.deepEqual(base.map(r=>r.name),['A','B','C','D']);
 assert.equal(rankTrial([],true,()=>assert.fail()).applied,false);
});
