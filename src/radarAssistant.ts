import {evaluateVibe,catalogueSeed,type ReleaseReference} from './catalogueVibe';
import type {AcousticReference} from './acousticMatch';
import type {PitchTrack} from './labelPitch';
import type {RadarLabel} from './radarCatalog';
import type {WebHit} from './liveLabelResearch';
import {normalizeStyle} from './styleMatching';
import {labelProfileByName,type LabelProfile} from './labelIntelligence';
export const RADAR_COST=5;
export const radarGenres=['Hard Techno','Hard Trance','Tech Trance','Peak Time','Driving','Deep / Hypnotic','Raw','Techno','Melodic Techno','Trance (Main Floor)','Trance (Raw / Deep / Hypnotic)','Hypnotic Trance','Raw Trance','Hard House','Hard Dance / Hardcore','Psy-Trance','Progressive Trance','Uplifting Trance','Vocal Trance','Melodic House','Progressive House','Tech House','Indie Dance','House','Electronic'] as const;
export type GenreRec={name:string;weight:number;reason:string};
const n=normalizeStyle;
export function recommendRadarGenres(style:string,bpm?:number):GenreRec[]{
 const tags=style.replace(/\s*\(tentative\)\s*/gi,'').split(/[;,/|]+/).map(x=>x.toLowerCase().replace(/[^a-z0-9]/g,'')).map(x=>x==='cinematichardtrance'?'hardtrance':x==='acid'?'acidtechno':x);const result=new Map<string,GenreRec>();
 const add=(name:string,weight:number,reason:string)=>{if((result.get(name)?.weight??0)<weight)result.set(name,{name,weight,reason});};
 const rules:Record<string,[string,number,string][]>={
  acidtechno:[['Driving',95,'Acid Techno has no separate platform tag; choose Driving for the rhythmic acid pattern.'],['Peak Time',90,'Energy-led techno proxy.'],['Techno',80,'Broader parent category.'],['Hard Techno',72,'Only if the kick and arrangement are genuinely hard.']],
  hardtrance:[['Hard Trance',100,'Direct platform subgenre.'],['Tech Trance',90,'Techno-trance crossover.'],['Trance (Main Floor)',82,'Parent category.'],['Hard Techno',65,'Adjacent hard crossover; check catalogue.']],
  cinematictechno:[['Peak Time',90,'Cinematic Techno has no dedicated category; choose the peak-time tag if driving.'],['Melodic Techno',86,'Use when cinematic melody and atmosphere lead.'],['Driving',82,'Use if rhythmic drive leads.'],['Techno',78,'Broader parent.'],['Hypnotic Trance',62,'Adjacent atmospheric crossover.']],
  neorave:[['Hard Techno',92,'Rave crossover.'],['Hard Trance',89,'Trance-led rave.'],['Driving',75,'Techno-led rave.']],
  peaktimetechno:[['Peak Time',100,'Direct subgenre.'],['Driving',85,'Close alternative.'],['Techno',80,'Parent.']],
  drivingtechno:[['Driving',100,'Direct subgenre.'],['Peak Time',85,'Close alternative.'],['Techno',80,'Parent.']],
  melodictechno:[['Melodic Techno',100,'Direct subgenre.'],['Peak Time',75,'Adjacent peak-time.'],['Melodic House',60,'Neighbor; check catalogue.']],
  hypnotictechno:[['Deep / Hypnotic',100,'Direct subgenre.'],['Raw',85,'Raw techno crossover.'],['Techno',80,'Parent.']],
  rawtechno:[['Raw',100,'Direct subgenre.'],['Deep / Hypnotic',85,'Near neighbor.'],['Techno',80,'Parent.']],
  hardtechno:[['Hard Techno',100,'Direct category.'],['Driving',83,'Driving crossover.'],['Peak Time',79,'Peak-time crossover.']],
  industrialtechno:[['Hard Techno',90,'Industrial hard crossover.'],['Raw',85,'Raw techno proxy.'],['Driving',80,'Driving proxy.']],
  techtrance:[['Tech Trance',100,'Direct subgenre.'],['Hard Trance',85,'Close alternative.'],['Trance (Main Floor)',80,'Parent.']]
 };
 for(const tag of tags){for(const [name,weight,reason] of rules[tag]??[])add(name,weight+(name==='Hard Techno'&&bpm&&bpm>=145&&tag==='acidtechno'?8:0),reason);for(const g of radarGenres)if(n(g)===tag)add(g,100,'Direct platform category.');}
 // Recognise full parent names with literal slashes (not the individual words).
 for(const g of radarGenres)if(n(g)===n(style))add(g,100,'Direct platform category.');
 return [...result.values()].sort((a,b)=>b.weight-a.weight);
}
export function radarUrl(url:string):{id:string;url:string}|null{try{const u=new URL(url);if(u.protocol!=='https:'||!['labelradar.com','www.labelradar.com'].includes(u.hostname))return null;const m=u.pathname.match(/^\/labels\/([a-z0-9._-]+)\/(profile|portal)\/?$/i);return m?{id:m[1],url:'https://www.labelradar.com/labels/'+m[1]+'/'+m[2].toLowerCase()}:null;}catch{return null;}}
export function mergeRadarLabels(a:RadarLabel[],b:RadarLabel[]){const result=new Map(a.map(x=>[x.id.toLowerCase(),x]));for(const row of b){const id=row.id.toLowerCase(),old=result.get(id);if(!old||old.source==='research'&&row.source!=='research')result.set(id,row);else if(old.source==='research')result.set(id,{...old,tags:[...new Set([...old.tags,...row.tags])]});}return [...result.values()];}
export function radarSearchQueries(recs:GenreRec[]){return [...new Set(recs.map(r=>r.name))].map(genre=>({genre,query:'site:labelradar.com/labels/ "'+genre+'" ("Genres" OR "demo" OR "portal")'}));}
export function searchHitToRadar(hit:WebHit,now:string):RadarLabel|null{const route=radarUrl(hit.url);if(!route)return null;const name=hit.title.replace(/\s*[-|–:]\s*(?:LabelRadar|Demo Submission|Label Profile).*$/i,'').trim();if(!name||/^labelradar$/i.test(name)||/^(submit|sign in|home|labels accepting demos)/i.test(name))return null;
 const snippet=hit.snippet.toLowerCase();const tags=radarGenres.filter(t=>{const re=new RegExp('(^|[^a-z])'+t.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'([^a-z]|$)');return re.test(snippet);});
 return {...route,name,tags:[...tags],source:'research',checkedAt:now,broad:tags.length>5};
}
export function importRadarRows(input:string,now:string):RadarLabel[]{
 const entries:RadarLabel[]=[];for(const line of input.split(/\r?\n/)){const [name,url,genreText,streamText]=line.split(/\t|~/).map(x=>x.trim());const route=radarUrl(url??'');if(!name||!route)continue;const tags=(genreText??'').split(/[|;,]/).map(g=>radarGenres.find(x=>n(x)===n(g.trim()))).filter((g):g is typeof radarGenres[number]=>!!g);const streams=streamText&&/^\d+$/.test(streamText)?Number(streamText):undefined;entries.push({...route,name,tags:[...new Set(tags)],streams,source:'research',checkedAt:now,broad:tags.length>5});}return entries;
}
export type RadarStatus='queued'|'submitted'|'shortlisted'|'passed'|'chat'|'signing-request'|'signed'|'refunded'|'withdrawn';
export const radarStatuses:Record<RadarStatus,string>={queued:'Planned',submitted:'Submitted / awaiting listen',shortlisted:'Shortlisted / full track',passed:'Passed',chat:'Conversation', 'signing-request':'Signing request – unconfirmed',signed:'Signed – confirmed',refunded:'Credits returned – confirmed',withdrawn:'Withdrawn'};
export type RadarSubmission={key:string;artist:string;track:string;label:string;labelId:string;url:string;genre:string;clipStart:number;status:RadarStatus;createdAt:string;submittedAt?:string;updatedAt:string;credits:number;notes:string;events?:{at:string;status:RadarStatus;note:string}[]};
export const radarKey=(artist:string,track:string,id:string)=>[n(artist),n(track),id.toLowerCase()].join(':');
export type RankRadar={label:RadarLabel;track:PitchTrack;genre:string;fit:number;reach:number|null;prestige:LabelProfile|undefined;prestigeScore:number|null;priority:number;vibe:ReturnType<typeof evaluateVibe>;reason:string;status?:RadarStatus;key:string};
export function rankRadar(artist:string,tracks:PitchTrack[],labels:RadarLabel[],ledger:RadarSubmission[],overrides:Record<string,string[]>={},refs:readonly AcousticReference[]=[],catalogue:readonly ReleaseReference[]=catalogueSeed):RankRadar[]{
 const map=new Map(ledger.map(s=>[s.key,s]));
 return tracks.filter(t=>t.title.trim()&&t.style.trim()).flatMap(track=>{
  const recs=recommendRadarGenres(track.style,track.bpm),manual=overrides[n(track.title)]??[],preferred=manual.length?recs.filter(r=>manual.includes(r.name)).concat(manual.filter(g=>!recs.some(r=>r.name===g)).map(name=>({name,weight:100,reason:'Artist-selected category.'}))):recs;
  return labels.flatMap(label=>{
   const matches=preferred.filter(r=>label.tags.some(t=>n(t)===n(r.name)));if(!matches.length)return [];
   const best=matches.sort((a,b)=>b.weight-a.weight)[0],key=radarKey(artist,track.title,label.id);
   const fit=Math.round(Math.min(100,Math.max(0,best.weight-(label.broad?23:0)-(label.source==='research'?15:0)+Math.min(5,(matches.length-1)*2))));
   const reach=label.streams===undefined?null:Math.round(Math.min(100,Math.log10(label.streams+1)/8*100));
   // Reach is a transparent proxy, not prestige or a prediction. No coverage = no ranking.
   const prestige=labelProfileByName(label.name),tierScore={Flagship:100,Established:88,Specialist:64,Developing:40,'Not assessed':null} as const;const prestigeScore=prestige?tierScore[prestige.tier]:null;
   const vibe=evaluateVibe(label.name,track,fit,preferred,prestigeScore??reach,refs,catalogue);const priority=vibe.priority;return [{label,track,genre:best.name,fit,reach,prestige,prestigeScore,priority,vibe,reason:best.reason,status:map.get(key)?.status,key}];
  });
 }).sort((a,b)=>Number(b.vibe.semanticReady)-Number(a.vibe.semanticReady)||Number(b.vibe.ready)-Number(a.vibe.ready)||b.priority-a.priority||b.fit-a.fit||a.label.name.localeCompare(b.label.name));
}
export function allocateCredits(rows:RankRadar[],remaining:number,ledger:RadarSubmission[],requireSound=false){const seen=new Set(ledger.filter(s=>s.status!=='withdrawn'||s.submittedAt).map(s=>s.labelId.toLowerCase()));const plan:RankRadar[]=[];let slots=Math.floor(Math.max(0,remaining)/RADAR_COST);for(const r of rows){if(!slots)break;if(r.vibe.metadata?.genreConflict||requireSound&&!r.vibe.ready)continue;if(r.status&&(r.status!=='withdrawn'||ledger.some(s=>s.key===r.key&&s.submittedAt))||!r.track.confirmed||r.fit<75||r.label.source==='research'||seen.has(r.label.id.toLowerCase()))continue;seen.add(r.label.id.toLowerCase());plan.push(r);slots--;}return plan;}
export function creditSummary(ledger:RadarSubmission[],budget:number){let planned=0,spent=0,returned=0;for(const s of ledger){if(s.status==='queued')planned+=s.credits;else if(s.submittedAt){spent+=s.credits;if(s.status==='refunded')returned+=s.credits;}}return {planned,spent,returned,remaining:Math.max(0,budget-planned-spent+returned)};}
export function refundDue(s:RadarSubmission,now=Date.now()){return s.status==='submitted'&&!!s.submittedAt&&now-Date.parse(s.submittedAt)>=60*86400000;}
export function notificationStatus(text:string):RadarStatus|null{
 if(/marked your track.*as signed|confirm.*sign/i.test(text))return 'signing-request';
 if(/wants to start a conversation/i.test(text))return 'chat';
 if(/not interested in releasing|unfortunately not interested|has passed on/i.test(text))return 'passed';
 if(/checking out the full song|shortlisted your track|shortlisted your demo/i.test(text))return 'shortlisted';
 if(/credits (?:have been |were |have now been )?(?:returned|refunded)|refunded.*credits/i.test(text))return 'refunded';
 return null;
}
export function matchNotification(text:string,ledger:RadarSubmission[]){const lower=n(text),status=notificationStatus(text);if(!status)return null;const matches=ledger.filter(s=>s.submittedAt&&n(s.track).length>=4&&n(s.label).length>=4&&lower.includes(n(s.track))&&lower.includes(n(s.label)));return matches.length===1?{key:matches[0].key,status}:null;}
