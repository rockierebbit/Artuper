import {safeWebUrl} from './labelResearch';
import {instagramHandle,type DirectoryEntry} from './outreachDirectory';
import {normalizeStyle,termsFor} from './styleMatching';
import type {WebHit} from './liveLabelResearch';
import type {PitchCampaign} from './labelPitch';
import type {Channel} from './contactTracker';
export type DJSource={title:string;url:string;snippet:string;kind:'tracklist'|'profile'|'promo'|'other';contact?:{channel:Channel;value:string};checkedAt:string};
export type DJNotes={channel:Channel;destination:string;source:string;confirmed:boolean;reference:string;referenceSource:string;observation:string;observationConfirmed:boolean;permission:boolean;finished:boolean;index:number;followupAllowed:boolean};
export const blankDJNotes=():DJNotes=>({channel:'instagram',destination:'',source:'',confirmed:false,reference:'',referenceSource:'',observation:'',observationConfirmed:false,permission:false,finished:false,index:0,followupAllowed:false});
const email=/^[A-Z0-9._+%-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;
export const validDJContact=(n:DJNotes)=>!!safeWebUrl(n.source)&&(n.channel==='email'?email.test(n.destination):n.channel==='instagram'?!!safeWebUrl(n.destination)&&!!instagramHandle(n.destination):!!safeWebUrl(n.destination));
export function djQueries(styles:string,name=''){
 const terms=[...new Set(styles.split(/[;,/]/).map(s=>s.trim()).filter(Boolean))].slice(0,4);
 const clean=(v:string)=>v.replace(/["\r\n]/g,'').slice(0,100);
 return name.trim()?[['Artist profile','"'+clean(name)+'" official DJ artist Instagram'],['Recent tracklists','"'+clean(name)+'" site:1001tracklists.com tracklist'],['Promo route','"'+clean(name)+'" ("send promos" OR "music promo" OR "promo submission" OR "promo@")'],['Recent sets','"'+clean(name)+'" DJ set tracklist '+terms.slice(0,2).map(clean).join(' ')]]:terms.flatMap(style=>[['Artist discovery','"'+clean(style)+'" DJ producer site:ra.co/dj'],['Tracklist discovery','"'+clean(style)+'" site:1001tracklists.com DJ set tracklist'],['Invited promos','"'+clean(style)+'" DJ ("send your music" OR "promo submission" OR "send promos")']]);
}
export function djSource(hit:WebHit,entry?:DirectoryEntry):DJSource|null{
 const url=safeWebUrl(hit.url);if(!url)return null;
 const u=new URL(url),text=hit.title+' '+hit.snippet,h=u.hostname.replace(/^www\./,'');
 const tracklist=h==='1001tracklists.com'||/tracklist/i.test(hit.title);
 const profile=!!instagramHandle(url)||h==='ra.co'||h==='beatport.com'||h==='linktr.ee'||/artist|profile|official/i.test(hit.title);
 const promo=/\b(?:send|submit|accept|receive)\b.{0,65}\b(?:promos?|music|tracks?)\b|\bpromo\s+(?:submission|form|inbox)s?\b|\bpromo@/i.test(text);
 const closed=/not (?:currently )?accepting|submissions (?:are )?(?:closed|paused)|no unsolicited/i.test(text);
 if(entry&&!normalizeStyle(text).includes(normalizeStyle(entry.name))&&![entry.url,entry.evidenceUrl].some(v=>{try{return new URL(v).hostname===u.hostname&&u.href===new URL(v).href}catch{return false}}))return null;
 const kind=tracklist?'tracklist':promo&&!closed?'promo':profile?'profile':'other';
 // Public role emails only, and only on an explicit music promo result.
 // Every search result is a candidate; never promote automatically to verified.
 let contact:DJSource['contact'];
 if(promo&&!closed){const e=text.match(/\bpromos?@[a-z0-9.-]+\.[a-z]{2,}\b/i)?.[0];if(e)contact={channel:'email',value:e};else if(/promo|demo|submit/i.test(u.pathname))contact={channel:'form',value:url};}
 if(instagramHandle(url))contact={channel:'instagram',value:url};
 return {title:hit.title,url,snippet:hit.snippet,kind,contact,checkedAt:new Date().toISOString().slice(0,10)};
}
export function djLead(hit:WebHit,styles:string):DirectoryEntry|null{
 const url=safeWebUrl(hit.url);if(!url)return null;const u=new URL(url),host=u.hostname.replace(/^www\./,'');
 if(!(host==='ra.co'&&u.pathname.startsWith('/dj/')||host==='beatport.com'&&u.pathname.startsWith('/artist/')))return null;
 const name=hit.title.replace(/\s*(?:[·|–—-]\s*)?(?:Artist Profile|Music & Downloads on Beatport|Beatport|Resident Advisor)\s*$/i,'').trim();
 if(!name||name.length>100||name.length<2)return null;const doc=normalizeStyle(hit.title+' '+hit.snippet);
 const matched=styles.split(/[;,/]/).map(s=>s.trim()).filter(s=>s&&termsFor(s).some(t=>t.length>=5&&doc.includes(t)));
 return {name,kind:'DJ',route:'research',url,evidenceUrl:url,exactStyles:[],relatedStyles:matched,evidence:hit.snippet.slice(0,400)||'Artist catalogue lead; review current musical repertoire.',guidance:'Search current sets and verify official contact. Search result only.',privateResearch:true,checkedAt:new Date().toISOString().slice(0,10)};
}
export function djPitch(c:PitchCampaign,n:DJNotes,e:DirectoryEntry){
 const t=c.tracks[n.index];if(!c.artist.trim()||!t?.title.trim())return {subject:'',body:''};
 const style=t.confirmed?t.style.split(/[;,/]/).map(v=>v.trim()).filter(Boolean).slice(0,3).join(' / ').toLowerCase():'';
 const observation=n.observationConfirmed&&safeWebUrl(n.referenceSource)&&n.reference.trim()&&n.observation.trim()?n.observation.trim():'';
 const link=safeWebUrl(t.link??'') || (c.tracks.filter(t=>t.title.trim()).length===1?safeWebUrl(c.playlist):'');
 const subject=c.artist.trim()+' – '+t.title.trim()+' (DJ promo)';
 const lines=['Hey '+e.name+',','', 'I’m '+c.artist.trim()+'. I’ve got '+(c.unreleased?'an unreleased':'a')+' track, '+t.title.trim()+(style?' ('+style+')':'')+'.',...(observation?[observation]:[]),'Thought it might work in one of your sets. '+(link?'Here’s a private listening link:':'') ,...(link?[link]:[]),'', 'If it fits your sound, I’d love to know what you think. Thanks!',c.artist.trim()];
 return {subject,body:lines.join('\n')};
}
export function djWarnings(c:PitchCampaign,n:DJNotes,e:DirectoryEntry){
 const t=c.tracks[n.index],warnings:string[]=[];
 if(!c.artist.trim()||!t?.title.trim())warnings.push('Choose an actual demo and enter the artist name in Label Desk.');
 if(!t?.confirmed||!t.style.trim())warnings.push('Confirm the track’s style in Label Desk.');
 if(!safeWebUrl(t?.link??'')&&!(c.tracks.filter(t=>t.title.trim()).length===1&&safeWebUrl(c.playlist)))warnings.push('Add an individual private track link. Do not send an entire EP to a DJ without invitation.');
 if(!n.permission)warnings.push('Confirm you can share this music without breaching label exclusivity or other rights.');
 if(!n.finished)warnings.push('Confirm the track is finished and suitable for club / radio use.');
 if(!n.confirmed||!validDJContact(n))warnings.push('Check the artist identity and relevant promo destination first.');
 if(n.reference.trim()&&(!n.observationConfirmed||!safeWebUrl(n.referenceSource)||!n.observation.trim()))warnings.push('Verify the reference and use your own observation, or clear the reference.');
 return warnings;
}
