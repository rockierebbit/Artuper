import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const dir=await mkdtemp(join(tmpdir(),'artuper-pack-')),file=join(dir,'pack.mjs');
await build({stdin:{contents:"export * from './src/demoPackRanking'; export {findOutreach} from './src/outreachDirectory';",resolveDir:process.cwd()},bundle:true,format:'esm',platform:'node',outfile:file});
const {rankDemoPack,makeDemoPackCsv,isSoundCloudPlaylistUrl,findOutreach}=await import(pathToFileURL(file));
await rm(dir,{recursive:true,force:true});
const tracks=[{title:'Track A',style:'Hard Trance',confirmed:true},{title:'Track B',style:'Neo Rave',confirmed:false},{title:'Track C',style:'Hard Techno',confirmed:true}];
test('returns the union of genre-tag matches and ranks by coverage then direct matches',()=>{
 const rows=rankDemoPack(tracks,'Label');
 const union=new Set(tracks.flatMap(t=>findOutreach('Label',t.style,false,true).filter(r=>r.match===1||r.match===3).map(r=>r.entry.name)));
 assert.equal(rows.length,union.size);assert(rows.some(r=>r.coverage===3));assert(rows.every(r=>r.direct<=r.coverage&&r.tracks.length===3&&r.coverage>0));
 assert(rows.every((r,i)=>!i||rows[i-1].coverage>=r.coverage));
 assert(rows.every((r,i)=>!i||rows[i-1].coverage!==r.coverage||rows[i-1].direct>=r.direct));
});
test('unanalysed tracks never trigger unranked full catalogues or full-pack matches',()=>{
 assert.deepEqual(rankDemoPack([{title:'Unknown',style:'',confirmed:false}],'Label'),[]);
 const rows=rankDemoPack([tracks[0],{title:'Unknown',style:'',confirmed:false},tracks[2]],'DJ');
 assert(rows.every(r=>r.coverage<=2&&r.tracks[1].match===0));
});
test('private leads remain research only, no adjacent matching when disabled',()=>{
 const imported=[{name:'Private example',kind:'Label',route:'research',url:'https://example.com',exactStyles:[],relatedStyles:['Hard Trance'],evidence:'Private lead',evidenceUrl:'https://example.com',guidance:'Verify'}];
 assert(rankDemoPack(tracks,'Label',imported,true).some(r=>r.entry.name==='Private example'&&r.entry.route==='research'));
 assert(!rankDemoPack(tracks,'Label',imported,false).some(r=>r.entry.name==='Private example'));
});
test('excludes release-only editorial and exports every row with evidence and confirmation',()=>{
 const rows=rankDemoPack(tracks,'Playlist');
 assert(rows.every(r=>r.entry.route!=='editorial'));
 const labels=rankDemoPack(tracks,'Label');
 const csv=makeDemoPackCsv(labels,[{...tracks[0],title:'=unsafe'},...tracks.slice(1)]);
 assert(csv.includes('Catalogue/source URL')&&csv.includes('Unconfirmed')&&csv.includes("'=unsafe")&&csv.includes('Not recorded'));
 assert.equal(csv.trimEnd().split('\r\n').length,labels.length+1);
});
test('accepts private playlist URLs, not individual tracks or spoofing domains',()=>{
 assert(isSoundCloudPlaylistUrl('https://soundcloud.com/artist/sets/demo/s-abc?si=123'));
 assert(isSoundCloudPlaylistUrl('https://on.soundcloud.com/abcd'));
 assert(!isSoundCloudPlaylistUrl('https://soundcloud.com/artist/track'));
 assert(!isSoundCloudPlaylistUrl('https://soundcloud.com.evil.example/artist/sets/demo'));
});
