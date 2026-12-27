import {csvCell} from './labelExport';
import {safeWebUrl} from './labelResearch';
import {notesKey} from './labelPitch';
export type Channel='email'|'instagram'|'form';
export type Outcome='sent'|'reply'|'interested'|'passed'|'signed'|'support'|'withdrawn';
export type ContactEvent={at:string;kind:Outcome|'followup';note:string;source?:string};
export type Submission={id:string;kind:'Label'|'DJ';name:string;artist:string;tracks:string[];channel:Channel;destination:string;source:string;subject:string;sentAt:string;followupAllowed:boolean;events:ContactEvent[];legacy?:boolean};
export const trackerKey='artuper.submission-history.v1';
export const outcomeLabels:Record<Outcome,string>={sent:'Awaiting reply',reply:'Reply received',interested:'Interested',passed:'Declined / passed',signed:'Signed',support:'DJ support',withdrawn:'Withdrawn'};
export function loadLocal<T>(key:string,fallback:T):T{try{return JSON.parse(localStorage.getItem(key)??'null')??fallback;}catch{return fallback;}}
export function saveLocal(key:string,value:unknown){try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}}
export function readTracker():Submission[]{const rows=loadLocal<Submission[]>(trackerKey,[]);return Array.isArray(rows)?rows.filter(r=>r&&typeof r.id==='string'&&Array.isArray(r.events)&&Array.isArray(r.tracks)&&typeof r.name==='string'):[];}
export function submissionId(kind:Submission['kind'],name:string,at:string){return kind+':'+name+':'+at;}
export function latestOutcome(row:Submission):Outcome{return [...row.events].reverse().find(e=>e.kind!=='followup')?.kind as Outcome??'sent';}
export function followupDue(row:Submission,now=Date.now()){return row.followupAllowed&&latestOutcome(row)==='sent'&&!row.events.some(e=>e.kind==='followup')&&now-Date.parse(row.sentAt)>=21*86400000;}
export function logSubmission(input:Omit<Submission,'id'|'events'>){const rows=readTracker(),id=submissionId(input.kind,input.name,input.sentAt);if(rows.some(r=>r.id===id))return true;return saveLocal(trackerKey,[...rows,{...input,id,events:[{at:input.sentAt,kind:'sent',note:'Manually marked sent.'}]}]);}
export function addContactEvent(id:string,event:ContactEvent){const rows=readTracker(),row=rows.find(r=>r.id===id);if(!row||event.kind==='sent'||(event.kind==='followup'&&!followupDue(row)))return false;const updated={...row,events:[...row.events,{...event,note:event.note.trim().slice(0,2000),source:safeWebUrl(event.source??'')||undefined}]};
 if(!saveLocal(trackerKey,rows.map(r=>r.id===id?updated:r)))return false;
 // Keep the existing Label Desk's campaign status in sync without rewriting
 // its destination, draft or selection; never attach a reply to a later send.
 if(row.kind==='Label'){const records=loadLocal<Record<string,any>>(notesKey,{}),r=records[row.name];if(r?.sentAt===row.sentAt){if(event.kind==='followup')r.followedAt=event.at;else r.stage=event.kind==='withdrawn'?'passed':event.kind==='interested'||event.kind==='support'?'reply':event.kind;saveLocal(notesKey,records);}}
 return true;
}
export function gmailSearch(row:Submission){if(row.channel!=='email'||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.destination))return '';const email=row.destination.replace(/["{}]/g,'');const query='from:('+email+') after:'+row.sentAt.slice(0,10).replaceAll('-','/');return 'https://mail.google.com/mail/u/0/#search/'+encodeURIComponent(query);}
export function instagramInbox(row:Submission){return row.channel==='instagram'?'https://www.instagram.com/direct/inbox/':'';}
export function trackerCsv(rows:Submission[]){return '\uFEFF'+[['Type','Recipient','Artist','Tracks','Channel','Destination','Source','Subject','Sent','Status','Last event','Notes','Response source','Follow-up due'],...rows.map(r=>[r.kind,r.name,r.artist,r.tracks.join('; '),r.channel,r.destination,r.source,r.subject,r.sentAt,outcomeLabels[latestOutcome(r)],r.events.at(-1)?.at??'',r.events.map(e=>e.note).filter(Boolean).join(' | '),r.events.at(-1)?.source??'',followupDue(r)?'Yes':'No'])].map(row=>row.map(csvCell).join(',')).join('\r\n');}
export function downloadText(name:string,data:string,type:string){const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1200);}
