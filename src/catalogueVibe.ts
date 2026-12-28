import {catalogueSimilarity,labelKey,compareLabelAudio,recommendLabelHook,type AcousticReference,type AcousticProfile} from './acousticMatch';
import type {RadarClip} from './radarClip';
import {normalizeStyle} from './styleMatching';
export type ReleaseReference={label:string;artist:string;title:string;released:string;genres:string[];bpm?:number;url:string};
const row=(label:string,url:string,items:string[]):ReleaseReference[]=>items.map(item=>{const [artist,title,released,genres,bpm]=item.split('~');return {label,artist,title,released,genres:genres.split('|'),bpm:Number(bpm)||undefined,url};});
const beatport='https://www.beatport.com/';
/** Public metadata sample checked 2026-12-28. No reference audio attached. */
export const catalogueSeed:ReleaseReference[]=[
 ...row('HTE Recordings',beatport+'label/hte-recordings/64429/tracks?page=1&per_page=50&preorders=true',[
 'Ed Lynam~Exothermic~2026-09-04~Hard Trance~142','Claas Inc.~Spectre~2026-08-28~Tech Trance~150','Luca Antolini, Andrea Montorsi~Crave The Dark~2026-08-21~Hard Trance~145','The Digital Devil~Just A Dream~2026-08-14~Hard Trance~142','Sasha Vatoff~The Cre8tor~2026-08-07~Hard Trance~150']),
 ...row('HTE Recordings',beatport+'label/hte-recordings/64429/tracks?page=2&per_page=50',[
 'Ciro Visone, Semper T.~The Most Wanted~2026-06-19~Trance (Main Floor)~140','Chaos Theory~Take Flight~2026-05-08~Hard Trance~145']),
 ...row('VERKNIPT Records',beatport+'fr/label/verknipt-records/118805/tracks',[
 'Yellow Claw, T A N E~Bass Got Me Up All Night~2026-10-23~Neo Rave~155','Merimell~Made For This~2026-10-16~Hard Techno~155','Activator, Rasky~Rave Religion~2026-10-02~Neo Rave~160']),
 ...row('VERKNIPT Records',beatport+'label/verknipt-records/118805/tracks?page=1&per_page=150',[
 'Wasback, June (1), CLAESSENS~Rock & Roll~2026-09-11~Neo Rave~160','Mha Iri, Helen Frey~Fire System~2026-08-28~Neo Rave~160','Nusha, Akoriz~Black Eyes~2026-08-14~Hard Techno~155','HOEHENANGST, JOTIS~Chaos of Creation~2026-07-17~Hard Techno~155']),
 ...row('Autektone Records',beatport+'label/autektone-records/55437/tracks?page=1&per_page=100&preorders=false',[
 'T78, Mr.Machine~Orion~2026-12-18~Trance (Main Floor)~150','Indecent Noise, Alessandra Roncone~Ronconoise~2026-12-18~Trance (Main Floor)~150','Manuel Es~The Cry Of The Wolf~2026-12-18~Trance (Main Floor)~127','Activator, Pherato~Oldschool Rave~2026-12-18~Hard Dance / Hardcore~160']),
 ...row('Autektone Records',beatport+'track/t/28439610?currency=AUD',['T78~Lizorr~2026-05-22~Peak Time|Driving~142']),
 ...row('Autektone Records',beatport+'track/the-heist/23030758',['WILLS, WE 3AT BEATS~The Heist~2026-01-16~Peak Time|Driving~150']),
 ...row('Autektone Records',beatport+'artist/don-paolo/180321/tracks',['Don Paolo, KROWTEK~Take Control~2026-04-10~Hard Trance~150']),
 ...row('Lunatik Rave Recordings',beatport+'label/lunatik-rave-recordings/149198/tracks?page=1&preorders=true',[
 'Jaxson Watson~Don\'t Stop The Party~2026-11-20~Mainstage~150','Ozgun, Jaxson Watson~Acid Sound~2026-10-23~Mainstage~160','A2A, Ozgun~Down Under~2026-09-18~Mainstage~152','Andrew Galaxy~Rave All Night~2026-02-13~Mainstage~150','Ozgun, Yellow Pvnk, JSPH~Feel So Alive~2026-01-16~Peak Time|Driving~145']),
 ...row('RSNT',beatport+'artist/perfect-poise/165438/tracks',['Perfect Poise~Control~2026-09-18~Trance (Main Floor)~142']),
 ...row('KLANG Rebellion Records',beatport+'track/problematic/23324741',['Stephan Crown, Sabrina LCF~Problematic~2026-01-30~Neo Rave~160']),
 ...row('KLANG Rebellion Records',beatport+'track/tekkno-train/20499819',['Zdo~Tekkno Train~2025-07-04~Hard Techno~153']),
 ...row('KLANG Rebellion Records White Label',beatport+'label/klang-rebellion-records-white-label/118697/tracks',[
 "Sta'an~Echoes of Us~2026-08-21~Melodic Techno~135","Sta'an~Redemption~2026-07-03~Melodic Techno~140",'DaTiV~Sequence~2026-02-13~Melodic Techno~146','Fall In Trance~Emphasis~2025-12-26~Melodic Techno~140']),
 ...row('Filth on Acid',beatport+'label/filth-on-acid/60985/tracks?page=1&per_page=150&preorders=false',[
 'Reinier Zonneveld, Fēlēs~Acid~2026-12-18~Neo Rave~148','Cynthia Spiering~Control~2026-12-18~Peak Time|Driving~148','Joyhauser~Timebreak~2026-12-18~Peak Time|Driving~140']),
 ...row('Unit One Recordings',beatport+'label/unit-one-recordings/55863/tracks?page=1&per_page=50&preorders=true',[
 'Iain Cross~Take Me High~2026-09-08~Hard Trance~146','Safety Sam~XoXo~2026-03-27~Hard Trance~146']),
 ...row('Outburst Records',beatport+'track/silver-arrow/29280117',['Mark Sherry, Allen Watts~Silver Arrow~2026-06-26~Tech Trance~142']),
 ...row('Outburst Records',beatport+'track/wakeup-call/23611500',['Gary Maguire, Evangelos (GR)~Wakeup Call~2026-02-13~Tech Trance~140']),
 ...row('Outburst Records',beatport+'track/pure-imagination/27749764',['Dan Cooper, Ren Faye, Brendan Bartels~Pure Imagination~2026-04-24~Tech Trance~140']),
 ...row('Outburst Records',beatport+'track/more-than-10/29021870',['Vlind~More Than 10~2026-06-05~Tech Trance~142']),
 ...row('Outburst Records',beatport+'track/engage/24263175',['BELINDA (CA)~Engage~2026-03-13~Tech Trance~140']),
 ...row('Kraftek',beatport+'label/kraftek/17363/tracks',[
 'Pleasurekraft, Paula van Klar~Embrace the Serpent~2026-10-30~Mainstage~136','Paula van Klar~The Finest~2026-06-26~Tech Trance~140','Paula van Klar~Mandala~2026-04-10~Peak Time|Driving~136','Benjamin Di Bora~A Dream Called Existence~2026-01-09~Peak Time|Driving~134','Pleasurekraft, Zimmz~Sympoiesis~2025-10-31~Peak Time|Driving~134','Pleasurekraft~Simulacra~2025-10-03~Peak Time|Driving~134']),
];
export const catalogueKey='artuper.catalogue-references.v1';
export function readCatalogueReferences():ReleaseReference[]{try{const rows=JSON.parse(localStorage.getItem(catalogueKey)??'[]');return Array.isArray(rows)?rows.filter(validRelease):[]}catch{return []}}
function validRelease(r:ReleaseReference){try{return typeof r.label==='string'&&!!r.label.trim()&&typeof r.title==='string'&&!!r.title.trim()&&typeof r.artist==='string'&&!!r.artist.trim()&&Array.isArray(r.genres)&&r.genres.length>0&&r.genres.every(g=>typeof g==='string')&&/^\d{4}-\d{2}-\d{2}$/.test(r.released)&&Number.isFinite(Date.parse(r.released))&&new URL(r.url).protocol==='https:'&&(r.bpm===undefined||Number.isFinite(r.bpm)&&r.bpm>=40&&r.bpm<=250)}catch{return false}}
export function importCatalogueRows(input:string){return input.split(/\r?\n/).flatMap(line=>{const [label,artist,title,released,genres,bpm,url]=line.split(/\t|~/).map(x=>x.trim());const r={label,artist,title,released,genres:genres?.split('|')??[],bpm:bpm?Number(bpm):undefined,url};return validRelease(r)?[r]:[]})}
export function mergeCatalogueReferences(rows:readonly ReleaseReference[]){const result=new Map<string,ReleaseReference>();for(const r of rows){if(!validRelease(r))continue;const key=[labelKey(r.label),normalizeStyle(r.artist),normalizeStyle(r.title.replace(/\s+(original mix|extended mix|radio edit)$/i,''))].join(':');result.set(key,r)}return [...result.values()]}
export function matchCatalogue(label:string,recs:readonly {name:string;weight:number}[],bpm:number|undefined,refs:readonly ReleaseReference[],now=Date.now()){
 const candidates=mergeCatalogueReferences(refs).filter(r=>labelKey(r.label)===labelKey(label)&&Date.parse(r.released)<=now&&now-Date.parse(r.released)<=730*86400000);
 const scores=candidates.map(r=>{const genre=Math.max(0,...recs.filter(g=>r.genres.some(v=>normalizeStyle(v)===normalizeStyle(g.name))).map(g=>g.weight));const tempo=bpm&&r.bpm&&r.bpm>=100?Math.max(0,100-Math.abs(bpm-r.bpm)*5):null;return {...r,score:Math.round(tempo===null?genre:.65*genre+.35*tempo)};});
 scores.sort((a,b)=>b.score-a.score);const score=catalogueSimilarity(scores.map(r=>r.score)),artists=new Set(scores.map(r=>normalizeStyle(r.artist))).size;
 return {score,count:scores.length,artists,nearest:scores.slice(0,3),releases:scores,medianBpm:(()=>{const v=scores.flatMap(r=>r.bpm&&r.bpm>=100?[r.bpm]:[]).sort((a,b)=>a-b);return v.length?v[Math.floor(v.length/2)]:null})()};
}
export function evaluateVibe(label:string,track:{acoustic?:AcousticProfile;bpm?:number;radarClips?:RadarClip[]},tagFit:number,recs:readonly {name:string;weight:number}[],prestige:number|null,local:readonly AcousticReference[],catalogue:readonly ReleaseReference[]){
 const sonic=compareLabelAudio(track.acoustic,label,local),metadata=matchCatalogue(label,recs,track.acoustic?.tempoReliable?track.acoustic.bpm??track.bpm:track.bpm,catalogue);
 // Musical evidence dominates prestige. Missing evidence is not a zero or an invented match.
 const components=[{weight:25,value:tagFit},...(sonic.score===null?[]:[{weight:sonic.confidence==='multi-reference'?55:30,value:sonic.score}]),...(metadata.score===null?[]:[{weight:15,value:metadata.score}]),...(prestige===null?[]:[{weight:5,value:prestige}])];
 const rawPriority=Math.round(components.reduce((s,c)=>s+c.weight*c.value,0)/components.reduce((s,c)=>s+c.weight,0));
 // A perfect tag match is not a perfect sound match. Keep missing audio visibly provisional.
 const evidenceCap=sonic.semanticConfidence==='multi-reference'?100:sonic.confidence==='multi-reference'?90:sonic.count?78:metadata.count>=3?74:metadata.count?65:55;
 const priority=Math.min(evidenceCap,rawPriority);
 const ready=sonic.confidence==='multi-reference'&&sonic.score!==null&&sonic.score>=72&&tagFit>=65;
 const semanticReady=ready&&sonic.semanticConfidence==='multi-reference'&&sonic.semanticScore!==null&&sonic.semanticScore>=70;
 const hook=recommendLabelHook(track.acoustic,track.radarClips??[],sonic.compared.map(c=>c.reference));
 return {sonic,metadata,priority,ready,semanticReady,hook,evidence:sonic.semanticConfidence==='multi-reference'?'CLAP + measured catalogue sample':sonic.semanticCount?'Limited CLAP comparison':sonic.confidence==='multi-reference'?'Measured catalogue sample':sonic.count?'Limited audio sample':metadata.count?'Public release metadata only':'Genre tags only'};
}
