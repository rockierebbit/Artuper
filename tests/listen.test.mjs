import {test} from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {build} from 'esbuild';
import {researchFetch} from '../worker/index.js';
import {File} from 'node:buffer';

if(!globalThis.crypto)globalThis.crypto=webcrypto;
const compiled=await build({entryPoints:['src/listening.ts'],bundle:true,platform:'node',format:'esm',write:false});
const {parseNotes,prepareDemo,lookupResult,remember}=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].contents).toString('base64'));
const origin='https://example.test';
const key='sk-or-v1-'+('a'.repeat(64));
const token='__Secure-artuper-or='+key;
const audio=new Uint8Array(1100);audio.set([255,251,224,68]);
const request=(path,headers={},body)=>new Request(origin+'/api/listen/'+path,{method:'POST',headers:{Origin:origin,...headers},body});
const upload=(headers={})=>request('analyse',{Cookie:token,'Content-Length':String(audio.length),'Content-Type':'audio/mpeg','X-Duration':'120',...headers},audio);
const report={styles:['Acid Techno','Hard Trance'],start:42,evidence:'0:10 synth, 0:42 acid bass',caveat:'Brief trance influence',pitch:'Acid over a steady kick.',reason:'First drop'};
const outcome=(value=report)=>Response.json({model:'openai/gpt-6.3-astra',choices:[{finish_reason:'stop',message:{content:JSON.stringify(value)}}],usage:{cost:0.03}});
const fail=()=>{throw Error('Unexpected upstream call')};

test('Connect uses S256, state, a short limit and a private scoped session',async()=>{
  const start=await researchFetch(request('connect'),{},fail);
  const target=new URL(start.headers.get('location'));
  assert.equal(target.origin,'https://openrouter.ai');
  assert.equal(target.searchParams.get('callback_url'),origin+'/api/listen/callback');
  assert.equal(target.searchParams.get('code_challenge_method'),'S256');
  assert.equal(target.searchParams.get('limit'),'1.00');
  const cookie=start.headers.get('set-cookie').split(';')[0];
  const [state,verifier]=cookie.split('=')[1].split('.');
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier));
  assert.equal(target.searchParams.get('code_challenge'),Buffer.from(digest).toString('base64url'));
  assert.equal(target.searchParams.get('state'),state);
  const callback=s=>new Request(origin+'/api/listen/callback?code=demo&state='+s,{headers:{cookie}});
  let calls=0;
  const exchange=async (url,options)=>{
    calls++;assert.equal(url,'https://openrouter.ai/api/v1/auth/keys');
    assert.deepEqual(JSON.parse(options.body),{code:'demo',code_verifier:verifier,code_challenge_method:'S256'});
    return Response.json({key});
  };
  const bad=await researchFetch(callback('wrong'),{},exchange);
  assert.match(bad.headers.get('location'),/failed$/);assert.equal(calls,0);
  const finish=await researchFetch(callback(state),{},exchange);
  assert.equal(calls,1);assert.equal(finish.status,303);
  assert.equal(finish.headers.get('location'),'/#label-desk?listen=ready');
  assert.match(finish.headers.get('set-cookie'),/Path=\/api\/listen; HttpOnly; Secure; SameSite=Strict; Max-Age=3600/);
  assert.equal(await finish.text(),'');
  const end=await researchFetch(request('disconnect',{Cookie:token}),{},fail);
  assert.match(end.headers.get('set-cookie'),/Max-Age=0/);
});
test('Refuse missing or foreign auth, bad sizes and invalid durations before inference',async()=>{
  const cases=[[{Cookie:''},401],[{Origin:'https://foreign.test'},403],[{'Content-Length':'19000000'},413],[{'X-Duration':'601'},400],[{'Content-Type':'text/plain'},415]];
  for(const [h,status] of cases)assert.equal((await researchFetch(upload(h),{},fail)).status,status);
  assert.equal((await researchFetch(request('status'),{},fail)).status,200);
  assert.deepEqual(await (await researchFetch(request('status'),{},fail)).json(),{connected:false});
});
test('Do not return private key details, provider errors or campaign data',async()=>{
  const res=await researchFetch(request('status',{Cookie:token}),{},async()=>Response.json({data:{label:key,limit_remaining:0.43}}));
  assert.deepEqual(await res.json(),{connected:true,remaining:0.43});
  for(const status of [401,402,403,429,500]){
    let calls=0;
    const r=await researchFetch(upload(),{},async()=>{calls++;return new Response(key,{status});});
    assert.equal(calls,1);assert.equal(r.status,status===500?502:status);assert(!(await r.text()).includes(key));
    if(status===401)assert.match(r.headers.get('set-cookie'),/Max-Age=0/);
  }
});
test('Exactly one structured audio request and only validated fields leave the worker',async()=>{
  let calls=0;
  const res=await researchFetch(upload({'X-Track':'personal-title'}),{},async(url,options)=>{
    calls++;assert.equal(url,'https://openrouter.ai/api/v1/chat/completions');
    assert.equal(options.headers.Authorization,'Bearer '+key);
    const raw=await options.body.text(),body=JSON.parse(raw);
    assert(!raw.includes('personal-title')&&!raw.includes(key));
    assert.equal(body.model,'openai/gpt-6.3-astra');
    assert.equal(body.provider.data_collection,'deny');
    assert.equal(body.max_tokens,1800);
    assert.equal(body.messages[0].content[1].input_audio.data,Buffer.from(audio).toString('base64'));
    return outcome({...report,extra:key});
  });
  assert.equal(calls,1);assert.equal(res.status,200);
  assert.deepEqual(await res.json(),{report,model:'openai/gpt-6.3-astra',cost:0.03});
});
test('Invalid clip, unsafe pitch, missing fields and unrecognised genres fail closed',async()=>{
  for(const bad of [{start:-1},{start:101},{pitch:'https://example.test/'},{styles:[]},{styles:['Unknown']},{reason:''}]){
    const res=await researchFetch(upload(),{},async()=>outcome({...report,...bad}));
    assert.equal(res.status,502);
  }
});
test('Strip common metadata, match exact content and do not cache audio or API keys',async()=>{
  const tagged=new File([new Uint8Array([73,68,51,4,0,0,0,0,0,3,111,110,101]),audio,'TAG'+'a'.repeat(125)],'Demo.mp3');
  const data=await prepareDemo(tagged);
  assert.deepEqual(new Uint8Array(await data.audio.arrayBuffer()),audio);
  const other=await prepareDemo(new File([audio],'Demo.mp3'));
  assert.notEqual(other.fingerprint,data.fingerprint);
  const local=new Map();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{setItem:(k,v)=>local.set(k,v),getItem:k=>local.get(k)}});
  const item={model:'openai/gpt-6.3-astra',report,cost:null,duration:120,fingerprint:data.fingerprint};
  remember(item);assert.deepEqual(lookupResult(data.fingerprint),item);assert.equal(lookupResult(other.fingerprint),null);
  await assert.rejects(prepareDemo(new File([new Uint8Array(1100)],'wrong.mp3')));
});
test('Imported reports are distinct from paid analysis and require a unique artist and track match',()=>{
  const c={artist:'Artist',tracks:[{title:'ONE',link:'private',confirmed:true,style:'Raw Techno'},{title:'Another'}]};
  const row={title:'One',duration:120,report,fingerprint:'0'.repeat(64)};
  const raw=JSON.stringify({format:'artuper-listening-v1',artist:'artist',tracks:[row]});
  const before=JSON.stringify(c);
  const [result]=parseNotes(raw,c);
  assert.equal(result.i,0);assert.equal(result.item.model,'imported');assert.equal(JSON.stringify(c),before);
  assert.throws(()=>parseNotes(raw,{...c,artist:'Mismatch'}));
  assert.throws(()=>parseNotes(raw,{...c,tracks:[...c.tracks,{title:'One'}]}));
});
test('A blank desk can start from a report without asserting unreleased status or approving styles',async()=>{
  const {prepareImport}=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].contents).toString('base64'));
  const empty={artist:'',bio:'',playlist:'',tracks:[{title:'',style:'',confirmed:false}],unreleased:true};
  const raw=JSON.stringify({format:'artuper-listening-v1',artist:'Artist',tracks:[{title:'Title',report,duration:120,fingerprint:'0'.repeat(64)}]});
  const result=prepareImport(raw,empty);
  assert.equal(result.campaign.tracks[0].title,'Title');
  assert.equal(result.campaign.tracks[0].confirmed,false);
  assert.equal(result.campaign.unreleased,false);
  assert.throws(()=>prepareImport(raw,{...empty,playlist:'private'}));
});

test('Production Worker keeps the Cloudflare execution context separate from outbound fetch',async t=>{
  const {default:worker}=await import('../worker/index.js');
  const ctx={waitUntil(){},passThroughOnException(){}};
  const calls=[];
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    calls.push(url);
    if(url.endsWith('/auth/keys'))return Response.json({key});
    if(url.endsWith('/key'))return Response.json({data:{limit_remaining:1}});
    if(url.endsWith('/search'))return Response.json({results:[]});
    return outcome();
  });
  const run=req=>worker.fetch(req,{},ctx);
  const init=await run(request('connect'));
  const cookie=init.headers.get('set-cookie').split(';')[0];
  const state=new URL(init.headers.get('location')).searchParams.get('state');
  const callback=await run(new Request(origin+'/api/listen/callback?code=demo&state='+state,{headers:{cookie}}));
  assert.equal(callback.headers.get('location'),'/#label-desk?listen=ready');
  const current=await run(request('status',{Cookie:token}));
  assert.deepEqual(await current.json(),{connected:true,remaining:1});
  assert.equal((await run(upload())).status,200);
  const search=await run(new Request(origin+'/api/research/search',{method:'POST',headers:{Origin:origin,Authorization:'Bearer tvly-example-key-123'},body:JSON.stringify({query:'acid techno label'})}));
  assert.equal(search.status,200);
  assert.deepEqual(calls,['https://openrouter.ai/api/v1/auth/keys','https://openrouter.ai/api/v1/key','https://openrouter.ai/api/v1/chat/completions','https://api.tavily.com/search']);
});
test('Last review follows artist and title but cannot replace a different master or an imported note',async()=>{
  const {linkReview,previousReview}=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].contents).toString('base64'));
  const local=new Map();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{setItem:(k,v)=>local.set(k,v),getItem:k=>local.get(k)}});
  const item={model:'openai/gpt-6.3-astra',report,cost:0.1,duration:120,fingerprint:'b'.repeat(64)};
  remember(item);linkReview('Artist','Demo',item.fingerprint);
  assert.deepEqual(previousReview('artist',' demo '),item);
  assert.equal(previousReview('Other','Demo'),null);
  assert.equal(lookupResult('a'.repeat(64)),null);
  const note={...item,model:'imported',fingerprint:'c'.repeat(64)};
  remember(note);linkReview('Artist','Demo',note.fingerprint);
  assert.deepEqual(previousReview('Artist','Demo'),item);
});
test('Do not show a stale credit limit immediately after a charge',async()=>{
  const {balanceAfter}=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].contents).toString('base64'));
  const before={connected:true,remaining:1},after={connected:true,remaining:0.916};
  assert.deepEqual(balanceAfter(before,before,0.084),{connected:true});
  assert.deepEqual(balanceAfter(before,after,0.084),after);
  assert.deepEqual(balanceAfter(before,{connected:false},0.084),{connected:false});
  assert.deepEqual(balanceAfter(before,before,0),before);
});
