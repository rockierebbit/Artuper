import {catalogueCorpus} from './catalogueCorpus';
import {labelKey,type AcousticReference} from './acousticMatch';
import {referenceIdentity} from './libraryImport';
import {normalizeStyle} from './styleMatching';

export type SoundSource={platform:string;url:string;role:'catalogue'|'channel'|'release credit'|'curation'|'statement';note:string};
export type ReleaseClaim={artist:string;title:string;url:string;date?:string;scope:'release family'|'package';imprint?:string};
export type LabelSoundResearch={label:string;direction:string;caution:string;sources:SoundSource[];claims:ReleaseClaim[]};
export const soundResearchChecked='2026-12-28';
const source=(platform:string,url:string,role:SoundSource['role'],note:string):SoundSource=>({platform,url,role,note});
const claim=(artist:string,title:string,url:string,date?:string,scope:ReleaseClaim['scope']='release family',imprint?:string):ReleaseClaim=>({artist,title,url,date,scope,imprint});
const ext='https://extaticrecords.com/releases/';
const kntxt='https://kntxt.be/releases/';
const mutant='https://linktr.ee/mutantdiscorecords';
const mutantYT='https://www.youtube.com/channel/UC23ZUywbnQvxtg6eNyNfvRw';
const technoBand='https://technogermanyrecords.bandcamp.com/';
const outburstYT='https://www.youtube.com/channel/UCRG56wm9OdScHDqnxl78awg';
/** A manually checked public metadata snapshot. No streamed audio, inference from title alone, or synthetic vectors. */
export const soundResearch:LabelSoundResearch[]=[
 {label:'EXTATIC Records',direction:'Acid, techno and rave; the recent release sample spans high-energy driving techno and neo rave.',caution:'A Maddix set or a curated rave playlist is not a list of EXTATIC releases.',sources:[source('Official site',ext,'catalogue','Label catalogue numbers and artist credits.'),source('YouTube','https://www.youtube.com/channel/UC8CkMkLh0ac92zQLrCpprjg','channel','Official label channel; use release credits, not every upload.'),source('YouTube','https://www.youtube.com/watch?v=tUJBWi0d3zs','release credit','Rolling: explicit EXTATIC phonogram credit and release date.')],claims:[
 claim('Maddix, Space 92','Rolling','https://www.youtube.com/watch?v=tUJBWi0d3zs','2025-07-11'),
 claim('Maddix','Sound of the Underground',ext+'xttc023/'),
 claim('Bassjackers, Nifra','I Feel U Feel',ext+'xttc095/','2026-10-16'),
 claim('RALLYY','Rock The Place',ext+'xttc104/'),claim('Sacha Harland','Ready To Go',ext+'xttc097/'),
 claim('The Rocketman, LAWTON, DOOLIE','Amsterdance',ext),claim('Ravekings, JSPH, Poizzoned','Quiere Techno',ext),
 claim('Mark Sixma, Faustix','Funky Shit',ext),claim('Nifra, Will Atkinson','No Gods',ext),claim('LYNSY','303 In My Face',ext),claim('Brisa (ES), A*S*Y*S','Discoteca',ext)]},
 {label:'KNTXT',direction:'Techno-rooted catalogue with trance and psychedelic crossover; official release pages include distinct imprints.',caution:'KNTXT, RPM and Époque must remain distinct. EP names alone do not identify their individual mixes. Do not equate Charlotte’s entire artist catalogue with KNTXT.',sources:[source('Official site',kntxt,'catalogue','Release listing separates main label, RPM and Époque.'),source('YouTube','https://www.youtube.com/channel/UC3zirRBwQq_yWkqIx8AXNWA','channel','Official label channel.'),source('Spotify','https://go.kntxt.be/spotify','curation','Official label link; verify each track credit.'),source('Spotify','https://open.spotify.com/intl-fr/album/7rdrIHvtAcAxbyMTC6fo9a','release credit','2025 album phonogram credit.')],claims:[
 claim('GMS, Avalon, Charlotte de Witte','The Portal','https://go.kntxt.be/036','2026-11-26','release family'),
 claim('Charlotte de Witte, Nava','Azadi (feat. NAVA)',kntxt,'2026-11-05','release family'),
 claim('GMS, Avalon, Charlotte de Witte','How You Move (Age of Acid Remix)',kntxt,undefined,'release family','RPM'),
 claim('SAMOH','Excluded',kntxt,'2026-05-21','release family','RPM'),
 claim('Charlotte de Witte','Resistance',kntxt,'2026-09-24','package'),claim('SAMOH','Changing Worlds',kntxt,'2026-02-26','package'),claim('Avalon, GMS','The Underground',kntxt,'2025-12-11','package'),claim('Alignment','Mystical Energy',kntxt,'2025-04-24','package')]},
 {label:'TAKEOFF',direction:'Space 92’s techno imprint; recent catalogue sample includes driving techno, acid crossover and faster rave.',caution:'Space 92 also releases on other labels. Owner links and artist channels alone are not label attribution.',sources:[source('Owner links','https://linktr.ee/space92','statement','Owner links to TAKEOFF.'),source('Beatportal','https://www.beatportal.com/articles/845508-space-92-new-label-takeoff','statement','Label launch.'),source('Beatport','https://www.beatport.com/release/disconnection/7606032','release credit','Explicit TAKEOFF release.')],claims:[claim('Amber Broos, Space 92','Disconnection','https://www.beatport.com/release/disconnection/7606032')]},
 {label:'Arcane Music',direction:'Eli Brown’s techno label; recent sample is predominantly peak-time/driving, with some crossover.',caution:'Eli Brown sets are not release catalogues. Arcane is not Victor Ruiz’s VOLTA.',sources:[source('YouTube','https://www.youtube.com/channel/UCHWrR4NyRwJ0BGAGRcFEapA','curation','Eli Brown artist channel; check explicitly credited releases.'),source('YouTube','https://www.youtube.com/watch?v=8bwctScsT40','release credit','God Gave Us Techno carries Arcane’s phonogram credit.'),source('Beatport','https://www.beatport.com/track/ahogar/28400566','release credit','Ahogar credited to Arcane.')],claims:[claim('Sarah De Warren, Tao Andra','God Gave Us Techno','https://www.youtube.com/watch?v=8bwctScsT40','2026-10-02'),claim('Karla Blum','Ahogar','https://www.beatport.com/track/ahogar/28400566','2026-05-01'),claim('Tao Andra','Transcend','https://www.beatport.com/pt/release/transcend/6915516','2026-06-12')]},
 {label:'Mutant Disco Records',direction:'Psytrance is the stated core, with room for related psychedelic styles.',caution:'Even if a techno demo has a similar acid texture, a high audio score alone does not establish a fit for this psytrance catalogue.',sources:[source('Official links',mutant,'catalogue','Owner-linked release links.'),source('YouTube',mutantYT,'channel','Label channel and named recent releases.'),source('Spotify','https://open.spotify.com/album/5PwDH8VpgVr7qoFJt6HfGH','release credit','Spiritual Beings phonogram credit.'),source('Owner blog','https://www.aceventuramusic.com/blog/announcing-my-new-label-mutant-disco-records','statement','Founder describes the label direction.')],claims:[claim('Ace Ventura, Ritmo, Volcano','Incoming Signal',mutant),claim('Lostly','Blue',mutant),claim('Outsiders, Antinomy','Ancient Star',mutantYT,'2026-12-18'),claim('Adirøs','Present Moment',mutantYT),claim('Vertical Mode','Reconnected',mutant),claim('Aion (IL)','Solitary Creatures',mutant),claim('Antinomy','Around Us',mutant),claim('Ace Ventura, Asgard','Spiritual Beings','https://open.spotify.com/album/5PwDH8VpgVr7qoFJt6HfGH','2026-06-26')]},
 {label:'High Voltage Recordings',direction:'Trance and tech trance; a recent sample includes harder and main-floor styles.',caution:'The founder’s personal Spotify selection may contain releases from other labels.',sources:[source('Official site','https://highvoltagerecordings.com/about/','statement','Label profile.'),source('Official links','https://linktr.ee/highvoltagerecordings','channel','Label-owned links.'),source('Spotify','https://open.spotify.com/playlist/5FjRmDwp8aeBOE2MDLJIXz','curation','Owner-linked selection, not confirmed label-only.'),source('Apple Music','https://music.apple.com/us/album/distant-echoes-single/1789858187','release credit','Distant Echoes single ℗ 2025 High Voltage.')],claims:[claim('Andrew Peters','Distant Echoes','https://music.apple.com/us/album/distant-echoes-single/1789858187','2025-01-31')]},
 {label:'Techno Germany Records',direction:'Hard techno and Schranz are prominent in current recorded releases.',caution:'Community uploads and event recordings are not automatically releases.',sources:[source('Bandcamp',technoBand,'catalogue','Label’s own releases and artist names.'),source('YouTube','https://www.youtube.com/channel/UC62xALaykl_VacFVqIctlGw','channel','Community channel with mixed content.')],claims:[claim('Circo','Memories (Schranz Rework)',technoBand+'album/circo-memories','2026-11-06'),claim('David Strasser','Memento',technoBand+'track/david-strasser-memento'),claim('O.B.I.','Schranz Will Never Die',technoBand+'album/o-b-i-schranz-will-never-die','2026-12-11','package'),claim('In Furcht','Future Schranz',technoBand+'track/in-furcht-future-schranz','2026-02-27')]},
 {label:'HTE Recordings',direction:'Hard trance-focused; distributor catalogue distinguishes the label from related imprints.',caution:'Historic compilations do not establish the latest release direction.',sources:[source('Official site','https://www.hterecordings.com/about-us','statement','Label’s public musical direction.'),source('Distributor','https://www.blackholerecordings.com/labels/hte-recordings','catalogue','Label-specific distributor page.'),source('Spotify','https://open.spotify.com/album/0qmwRDU2bK0Bt802uDPx0v','release credit','Historic compilation; not recent evidence.')],claims:[]},
 {label:'Outburst Records',direction:'Tech-trance and trance; use individual release credits and distinguish related sublabels.',caution:'Do not treat every Mark Sherry selection as an Outburst signing.',sources:[source('YouTube',outburstYT,'channel','Official label channel and named releases.')],claims:[claim('Mark Sherry, Allen Watts','Silver Arrow',outburstYT),claim('Vlind','More Than 10',outburstYT),claim('Dan Cooper, Ren Faye, Brendan Bartels','Pure Imagination',outburstYT),claim('BELINDA (CA)','Engage',outburstYT),claim('Gary Maguire, Evangelos (GR)','Wakeup Call',outburstYT)]},
 {label:'Autektone Records',direction:'Techno label founded by T78; recent distribution sample spans techno, trance and harder rave sounds.',caution:'Sets and promotional uploads may mix multiple labels.',sources:[source('YouTube','https://www.youtube.com/channel/UC-Ys9wAusYTudIIlhjYRdIw','channel','Official label channel.'),source('Official site','https://www.autektone.com/t78/','statement','Founder and label information.')],claims:[]},
 {label:'Armada Music',direction:'Broad umbrella catalogue, including trance, house and other electronic music. Identify the actual imprint.',caution:'A State of Trance and Armada’s other imprints are different A&R targets; parent catalogue is not a coherent training class.',sources:[source('Official site','https://www.armadamusic.com/about','statement','Company scope.'),source('Official site','https://www.armadamusic.com/music/trance','curation','Genre category, not one imprint.'),source('Official site','https://www.armadamusic.com/labels/a-state-of-trance','catalogue','Specific A State of Trance imprint.'),source('YouTube','https://www.youtube.com/channel/UCGZXYc32ri4D0gSLPf2pZXQ','channel','Parent company channel.')],claims:[]},
 {label:'VERKNIPT Records',direction:'Hard dancefloor catalogue; recent distribution sample contains hard techno and neo rave.',caution:'Festival sets and the record label must be separated.',sources:[source('Official site','https://www.verknipt.org/verknipt/records/','statement','Label’s own page.')],claims:[]},
 {label:'Filth on Acid',direction:'Reinier Zonneveld’s techno imprint; recent sample includes acid, driving techno and rave crossover.',caution:'Use the label’s own release playlist, not all Reinier Zonneveld selections.',sources:[source('Official links','https://linktr.ee/filthonacid','catalogue','Official release links and label playlist.'),source('Spotify','https://open.spotify.com/embed/playlist/2iGXdPshDY7wXncATWMxK9','curation','Release playlist linked to founder; verify credits individually.')],claims:[]},
];
/** Match a release family, not a byte-identical recording. Original/Extended are treated as the same family; remixes remain distinct. */
const sortedCredits=(artist:string)=>artist.split(/\s*(?:,| & | and )\s*/i).map(normalizeStyle).filter(Boolean).sort().join(', ');
export const catalogueFamily=(label:string,artist:string,title:string)=>referenceIdentity(label,sortedCredits(artist),title.replace(/ Extended Remix\)$/i,' Remix)'));
const family=catalogueFamily;
// Public distribution catalogue credits corroborate the release family, not the audio
// version or independent licensing. The official KNTXT imprint mapping overrides the distributor umbrella.
const byLabel=new Map<string,ReleaseClaim[]>(),byFamily=new Map<string,ReleaseClaim[]>();
function indexClaim(label:string,c:ReleaseClaim){
 const labelId=labelKey(label),key=family(label,c.artist,c.title);
 if(!byLabel.has(labelId))byLabel.set(labelId,[]);
 byLabel.get(labelId)!.push(c);
 if(c.scope==='release family'){if(!byFamily.has(key))byFamily.set(key,[]);byFamily.get(key)!.push(c);}
}
for(const report of soundResearch)for(const c of report.claims)indexClaim(report.label,c);
for(const row of catalogueCorpus){
 indexClaim(row.label,claim(row.artist,row.title,row.url,row.released));
 if(row.sourceLabel&&row.imprintUrl)indexClaim(row.sourceLabel,claim(row.artist,row.title,row.imprintUrl,row.released,'release family',row.label));
}
export function releaseClaims(label:string){return byLabel.get(labelKey(label))??[];}
export function claimMatches(ref:Pick<AcousticReference,'label'|'artist'|'title'>,claims?:readonly ReleaseClaim[]){
 const key=family(ref.label,ref.artist??'',ref.title);
 return claims?claims.filter(c=>c.scope==='release family'&&family(ref.label,c.artist,c.title)===key):byFamily.get(key)??[];
}
export function sourceCorroboration(ref:Pick<AcousticReference,'label'|'artist'|'title'>){
 const matches=claimMatches(ref);
 const conflicting=matches.find(c=>c.imprint&&labelKey(c.imprint)!==labelKey(ref.label));
 if(conflicting)return {status:'imprint conflict' as const,claim:conflicting};
 const confirmed=matches.find(c=>!c.imprint||labelKey(c.imprint)===labelKey(ref.label));
 return confirmed?{status:'release family corroborated' as const,claim:confirmed}:{status:'not cross-checked' as const,claim:undefined};
}
export function crossCheckedReferences(refs:readonly AcousticReference[]){return refs.filter(r=>sourceCorroboration(r).status==='release family corroborated');}
export function releaseIsUnmeasured(label:string,c:ReleaseClaim,refs:readonly AcousticReference[]){
 return c.scope==='release family'&&!c.imprint&&!refs.some(r=>labelKey(r.label)===labelKey(label)&&claimMatches(r,[c]).length>0&&r.profile.active&&r.profile.semantic);
}
