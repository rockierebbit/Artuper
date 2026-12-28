import {sourceCorroboration,catalogueFamily} from './labelSoundResearch';
import {catalogueCorpus} from './catalogueCorpus';
import {labelKey,creditedArtists,independentArtistGroups,compareLabelAudio,recommendLabelHook,type AcousticReference,type AcousticProfile} from './acousticMatch';
import type {RadarClip} from './radarClip';
import {normalizeStyle} from './styleMatching';
export type ReleaseReference={label:string;artist:string;title:string;released:string;genres:string[];bpm?:number;url:string;variant?:string;sourceLabel?:string;imprintUrl?:string};
const row=(label:string,url:string,items:string[]):ReleaseReference[]=>items.map(item=>{const [artist,title,released,genres,bpm]=item.split('~');return {label,artist,title,released,genres:genres.split('|'),bpm:Number(bpm)||undefined,url};});
const beatport='https://www.beatport.com/';
/** Public metadata sample checked 2026-12-28. No reference audio attached. */
export const catalogueSeed:ReleaseReference[]=[
 // Targeted follow-up: factual release metadata from indexed Beatport catalogue/track pages, 2026-12-28.
 ...row('EXTATIC Records',beatport+'label/extatic-records/114243/tracks?page=1&per_page=50&preorders=false',[
 'RALLYY~Rock The Place~2026-12-18~Neo Rave|Peak Time|Driving~155','Nano, The Rocketman~Oh Lord~2026-12-11~Peak Time|Driving~150','Showtek, The Rocketman~Here We Go~2026-12-11~Peak Time|Driving~150']),
 ...row('EXTATIC Records',beatport+'es/label/extatic-records/114243/tracks?page=1&per_page=50',[
 'Sacha Harland~Ready To Go~2026-10-30~Peak Time|Driving~153','Bassjackers, Nifra~I Feel U Feel~2026-10-16~Neo Rave~150']),
 ...row('TAKEOFF',beatport+'label/takeoff/127655/tracks?page=1&per_page=25&preorders=false',[
 'Neils Reno~Climax~2026-10-23~Peak Time|Driving~138','MT93 (IT), NACCHO~La Magia~2026-10-23~Tech Trance|Trance (Main Floor)~140','Nelayan~Stella~2026-10-02~Peak Time|Driving|Psy-Techno~145','DAMEN~Games~2026-09-18~Peak Time|Driving~130']),
 ...row('TAKEOFF',beatport+'label/takeoff/127655/tracks',[
 "Bassjackers, Space 92~I'm On Acid~2026-08-14~Neo Rave~150",'Popof~Acid Drop~2026-07-31~Peak Time|Driving~140','Alignment, Space 92~Proton~2026-07-17~Mainstage~150','Milio Ruando, Bouras~Prophecy~2026-06-12~Peak Time|Driving~143']),
 ...row('Mutant Disco Records',beatport+'label/mutant-disco-records/127407/tracks?page=1&per_page=50&preorders=true',[
 'Outsiders, Antinomy~Ancient Star~2026-12-18~Psy-Trance~148','Adirøs~Present Moment~2026-12-07~Psy-Trance~145']),
 ...row('Mutant Disco Records',beatport+'label/mutant-disco-records/127407/tracks',[
 'Vertical Mode~Reconnected~2026-10-30~Psy-Trance~140','Ace Ventura, Ritmo, Volcano~Incoming Signal~2026-10-02~Psy-Trance~143','Aion (IL)~Solitary Creatures~2026-09-18~Psy-Trance~144','Antinomy~Around Us~2026-09-04~Psy-Trance~142']),
 ...row('Arcane Music',beatport+'fr/label/arcane-music/86806/tracks',[
 'Victor Ruiz, Kos:mo, Jabul~Open Up~2026-12-11~Peak Time|Driving~132','Rafael Cerato, Adam Sellouk~Level Up~2026-11-27~Mainstage~128','Drunken Kong~Dark Days~2026-11-13~Peak Time|Driving~134']),
 ...row('Arcane Music',beatport+'track/ahogar/28400566',['Karla Blum~Ahogar~2026-05-01~Peak Time|Driving~138']),
 ...row('Arcane Music',beatport+'track/freakout/24183277',['Victor Ruiz, Moreira (BR)~Freakout!~2026-03-06~Peak Time|Driving|Psy-Techno~134']),
 ...row('Arcane Music',beatport+'pt/release/transcend/6915516',['Tao Andra~Transcend~2026-06-12~Peak Time|Driving~138']),
 ...row('Arcane Music',beatport+'de/chart/my-bassline-chart-february-2026/880599',['Jay Lumen~My Bassline~2026-02-20~Peak Time|Driving~136']),
 ...row('High Voltage Recordings',beatport+'label/high-voltage-recordings/93519/tracks',[
 'Adam Reece, Allen Watts~Melodies Reign (Allen Watts Remix)~2026-12-19~Trance (Main Floor)~140','Iain M~Imagine~2026-12-11~Trance (Main Floor)~142','Dean Hynd~Welcome To the Rave~2026-12-04~Tech Trance|Trance (Main Floor)~142','Inoblivion~Dystopia~2025-04-04~Tech Trance|Trance (Main Floor)~145','BELINDA (CA)~Primal Reversion~2025-03-21~Tech Trance|Trance (Main Floor)~140','Akku, Divisional Phrase~N09~2025-03-14~Hard Trance|Trance (Main Floor)~140']),
 ...row('Techno Germany Records',beatport+'track/underground/22819233',['O.B.I.~Underground~2025-11-28~Hard Techno~155']),
 ...row('Techno Germany Records',beatport+'artist/njasti/1061655/tracks',['David Strasser, Njasti~Gift~2026-11-27~Hard Techno~154']),
 ...row('Techno Germany Records',beatport+'artist/vendex/633603/tracks',['O.B.I., Vendex~Unleash Chaos~2026-12-11~Hard Techno~156']),
 ...row('Techno Germany Records',beatport+'label/techno-germany-records/90175/tracks?page=1&per_page=50',[
 'Neon Graveyard, scullly, 7.Stock~SONNE SCHEINT NICHT MEHR~2026-09-04~Hard Techno~156','Noise Not War, LIO (DE), NELL (DE)~ROT WIRD SCHWARZ~2026-08-28~Hard Techno~154']),
 ...row('KNTXT',beatport+'pt/track/mystical-energy/20300114',['Alignment~Mystical Energy~2025-04-24~Hard Dance / Hardcore~150']),
 ...row('KNTXT',beatport+'label/kntxt/80918/tracks',['Charlotte de Witte~Another Place~2026-09-24~Peak Time|Driving~140']),
 ...row('Drumcode',beatport+'label/drumcode/2027/tracks?page=3',[
 '19:26, Bittermind~Dancing~2026-07-31~Peak Time|Driving~130','Rafael Cerato, Charles D (USA)~Right Now~2026-07-31~Peak Time|Driving~128','Mark Reeve~Work~2026-07-31~Peak Time|Driving~132','KENZ (US)~Blade~2026-07-31~Mainstage~132','Layton Giordani, KASIA (ofc)~The Realm~2026-07-17~Peak Time|Driving~130','Oliver Huntemann, Kaufmann (DE)~K.O.~2026-07-03~Peak Time|Driving~130']),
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
 ...catalogueCorpus,
];
export const catalogueKey='artuper.catalogue-references.v1';
export function readCatalogueReferences():ReleaseReference[]{try{const rows=JSON.parse(localStorage.getItem(catalogueKey)??'[]');return Array.isArray(rows)?rows.filter(validRelease):[]}catch{return []}}
function validRelease(r:ReleaseReference){try{return typeof r.label==='string'&&!!r.label.trim()&&typeof r.title==='string'&&!!r.title.trim()&&typeof r.artist==='string'&&!!r.artist.trim()&&Array.isArray(r.genres)&&r.genres.length>0&&r.genres.every(g=>typeof g==='string')&&/^\d{4}-\d{2}-\d{2}$/.test(r.released)&&Number.isFinite(Date.parse(r.released))&&new URL(r.url).protocol==='https:'&&(r.bpm===undefined||Number.isFinite(r.bpm)&&r.bpm>=40&&r.bpm<=250)}catch{return false}}
export function importCatalogueRows(input:string){return input.split(/\r?\n/).flatMap(line=>{const [label,artist,title,released,genres,bpm,url]=line.split(/\t|~/).map(x=>x.trim());const r={label,artist,title,released,genres:genres?.split('|')??[],bpm:bpm?Number(bpm):undefined,url};return validRelease(r)?[r]:[]})}
export function mergeCatalogueReferences(rows:readonly ReleaseReference[]){
 const result=new Map<string,ReleaseReference>();
 for(const r of rows){
  if(!validRelease(r)||sourceCorroboration(r).status==='imprint conflict')continue;
  const key=catalogueFamily(r.label,r.artist,r.title);
  const old=result.get(key);
  // A reissue or compilation should not make an older recording seem newer.
  // Prefer distribution snapshot rows when the release date is identical.
  if(!old||r.released<old.released||r.released===old.released)result.set(key,r);
 }
 return [...result.values()];
}
const days=(r:ReleaseReference,now:number)=>(now-Date.parse(r.released))/86400000;
export function recentCatalogue(label:string,refs:readonly ReleaseReference[],now=Date.now()){
 return mergeCatalogueReferences(refs.filter(r=>labelKey(r.label)===labelKey(label))).filter(r=>days(r,now)>=0&&days(r,now)<=730);
}
/** Recency and diversity: a whole compilation released on one day and a prolific artist cannot count as independent tastes. */
export function catalogueWeights(rows:readonly ReleaseReference[],now=Date.now()){
 const dates=new Map<string,number>(),credits=new Map<string,number>();
 const artists=rows.map(r=>creditedArtists(r));
 rows.forEach((r,i)=>{dates.set(r.released,(dates.get(r.released)??0)+1);for(const a of artists[i])credits.set(a,(credits.get(a)??0)+1);});
 return rows.map((r,i)=>Math.pow(.5,Math.max(0,days(r,now))/365)/Math.max(1,dates.get(r.released)??1,...artists[i].map(a=>credits.get(a)??1)));
}
function weightedMean(values:readonly {value:number;weight:number}[]){
 const total=values.reduce((sum,v)=>sum+v.weight,0);return total?values.reduce((sum,v)=>sum+v.value*v.weight,0)/total:null;
}
export function catalogueProfile(label:string,refs:readonly ReleaseReference[],now=Date.now()){
 const releases=recentCatalogue(label,refs,now),weights=catalogueWeights(releases,now),total=weights.reduce((a,b)=>a+b,0),genre=new Map<string,{name:string;weight:number;count:number}>();
 releases.forEach((r,i)=>{const unique=new Map(r.genres.map(g=>[normalizeStyle(g),g]));for(const [key,name] of unique){const g=genre.get(key)??{name,weight:0,count:0};g.weight+=weights[i];g.count++;genre.set(key,g);}});
 const tempos=releases.flatMap((r,i)=>r.bpm&&r.bpm>=100&&r.bpm<=200?[{value:r.bpm,weight:weights[i]}]:[]).sort((a,b)=>a.value-b.value);
 const tempoTotal=tempos.reduce((a,b)=>a+b.weight,0);function quantile(q:number){if(!tempos.length)return null;let acc=0;for(const t of tempos){acc+=t.weight;if(acc>=tempoTotal*q)return t.value;}return tempos[tempos.length-1].value;}
 return {releases,weights,count:releases.length,artistGroups:independentArtistGroups(releases),releaseDays:new Set(releases.map(r=>r.released)).size,uniqueCreditStrings:new Set(releases.map(r=>normalizeStyle(r.artist))).size,genreShares:[...genre.values()].map(g=>({...g,share:total?g.weight/total:0})).sort((a,b)=>b.share-a.share),medianBpm:quantile(.5),bpmLow:quantile(.1),bpmHigh:quantile(.9),ambiguousBpm:releases.filter(r=>r.bpm!==undefined&&(r.bpm<100||r.bpm>200)).length};
}
export function matchCatalogue(label:string,recs:readonly {name:string;weight:number}[],bpm:number|undefined,refs:readonly ReleaseReference[],now=Date.now()){
 const profile=catalogueProfile(label,refs,now),candidates=profile.releases;
 const genreWeight=(r:ReleaseReference)=>Math.max(0,...recs.filter(g=>r.genres.some(v=>normalizeStyle(v)===normalizeStyle(g.name))).map(g=>g.weight));
 const genreMatches=candidates.filter(r=>genreWeight(r)>0).length;
 const scores=candidates.map((r,i)=>{const genre=genreWeight(r);const tempo=bpm&&r.bpm&&r.bpm>=100&&r.bpm<=200?Math.max(0,100-Math.abs(bpm-r.bpm)*5):null;return {...r,weight:profile.weights[i],score:Math.round(tempo===null?genre:.65*genre+.35*tempo)};});
 const mean=weightedMean(scores.map(r=>({value:r.score,weight:r.weight})));
 const genreCoverage=weightedMean(scores.map(r=>({value:genreWeight(r)>0?1:0,weight:r.weight})));
 scores.sort((a,b)=>b.score-a.score);
 // Near matches matter, but one outlier must not overrule the weighted catalogue direction.
 const near=weightedMean(scores.slice(0,Math.max(1,Math.ceil(scores.length/4))).map(r=>({value:r.score,weight:r.weight})));
 const score=mean===null?null:Math.round(.7*mean+.3*(near??mean));
 return {score,count:scores.length,artists:profile.uniqueCreditStrings,artistGroups:profile.artistGroups,releaseDays:profile.releaseDays,genreMatches,genreCoverage,genreConflict:recs.length>0&&scores.length>=4&&profile.artistGroups>=3&&genreMatches===0,nearest:scores.slice(0,3),releases:scores,medianBpm:profile.medianBpm};
}
/** Prefer new independent artists/new days for the next authorized audio measurement. */
export function catalogueAcquisitionQueue(label:string,refs:readonly ReleaseReference[],measured:readonly AcousticReference[],limit=20,now=Date.now()){
 const candidates=recentCatalogue(label,refs,now).filter(r=>!measured.some(m=>m.profile.active&&m.profile.semantic&&catalogueFamily(m.label,m.artist??'',m.title)===catalogueFamily(r.label,r.artist,r.title)));
 const usedArtists=new Set(measured.filter(m=>labelKey(m.label)===labelKey(label)&&m.profile.active&&m.profile.semantic).flatMap(creditedArtists)),usedDays=new Set(measured.filter(m=>labelKey(m.label)===labelKey(label)&&m.profile.active&&m.profile.semantic).flatMap(m=>m.released?[m.released]:[]));
 const chosen:ReleaseReference[]=[];
 while(candidates.length&&chosen.length<limit){const priority=(r:ReleaseReference)=>Number(!creditedArtists(r).some(a=>usedArtists.has(a)))*2+Number(!usedDays.has(r.released))+Math.pow(.5,days(r,now)/365);candidates.sort((a,b)=>priority(b)-priority(a)||b.released.localeCompare(a.released));const r=candidates.shift()!;chosen.push(r);for(const n of creditedArtists(r))usedArtists.add(n);usedDays.add(r.released);}
 return chosen;
}
export function evaluateVibe(label:string,track:{acoustic?:AcousticProfile;bpm?:number;radarClips?:RadarClip[]},tagFit:number,recs:readonly {name:string;weight:number}[],prestige:number|null,local:readonly AcousticReference[],catalogue:readonly ReleaseReference[]){
 const sonic=compareLabelAudio(track.acoustic,label,local),metadata=matchCatalogue(label,recs,track.acoustic?.tempoReliable?track.acoustic.bpm??track.bpm:track.bpm,catalogue);
 // Musical evidence dominates prestige. Missing evidence is not a zero or an invented match.
 const components=[{weight:25,value:tagFit},...(sonic.score===null?[]:[{weight:sonic.confidence==='multi-reference'?55:30,value:sonic.score}]),...(metadata.score===null?[]:[{weight:15,value:metadata.score}]),...(prestige===null?[]:[{weight:5,value:prestige}])];
 const rawPriority=Math.round(components.reduce((s,c)=>s+c.weight*c.value,0)/components.reduce((s,c)=>s+c.weight,0));
 // A perfect tag match is not a perfect sound match. Keep missing audio visibly provisional.
 const evidenceCap=sonic.semanticConfidence==='multi-reference'?100:sonic.confidence==='multi-reference'?90:sonic.count?78:metadata.count>=3?74:metadata.count?65:55;
 const priority=Math.min(metadata.genreConflict?45:evidenceCap,rawPriority);
 const ready=!metadata.genreConflict&&sonic.confidence==='multi-reference'&&sonic.score!==null&&sonic.score>=72&&tagFit>=65;
 const semanticReady=ready&&sonic.semanticConfidence==='multi-reference'&&sonic.semanticScore!==null&&sonic.semanticScore>=70;
 const hook=recommendLabelHook(track.acoustic,track.radarClips??[],sonic.compared.map(c=>c.reference));
 return {sonic,metadata,priority,ready,semanticReady,hook,evidence:metadata.genreConflict?'Catalogue genre conflict — research only':sonic.semanticConfidence==='multi-reference'?'CLAP + measured catalogue sample':sonic.semanticCount?'Limited CLAP comparison':sonic.confidence==='multi-reference'?'Measured catalogue sample':sonic.count?'Limited audio sample':metadata.count?'Public release metadata only':'Genre tags only'};
}
