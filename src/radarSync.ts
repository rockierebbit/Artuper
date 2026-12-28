import type {RadarStatus,RadarSubmission} from './radarAssistant';

export const SYNC_SCHEMA='artuper.labelradar.events.v1';
export type ReceiptStatus='shortlisted'|'passed'|'chat'|'signing-request'|'refund-notice';
export const receiptLabels:Record<ReceiptStatus,string>={shortlisted:'Shortlisted / full track',passed:'Passed',chat:'Conversation requested','signing-request':'Signing request (not a signed contract)','refund-notice':'Potential credit return — verify balance'};
export type StatusReceipt={id:string;artist:string;track:string;label:string;status:ReceiptStatus;occurredAt:string;source:'gmail'|'labelradar';sourceUrl?:string};
export type InboxReceipt=StatusReceipt & {state:'pending'|'applied'|'reviewed';receivedAt:string;appliedKey?:string};
const clean=(x:unknown,max=160)=>typeof x==='string'?x.trim().slice(0,max):'';
const identity=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
const statuses=new Set(Object.keys(receiptLabels));
function sourceUrl(value:unknown,source:StatusReceipt['source']){
 try{const u=new URL(String(value));if(u.protocol!=='https:'||u.username||u.password)return undefined;
 if(source==='gmail'&&u.hostname==='mail.google.com'&&u.pathname.startsWith('/mail/'))return u.href;
 if(source==='labelradar'&&(u.hostname==='labelradar.com'||u.hostname==='www.labelradar.com'))return u.href;
 }catch{}return undefined;
}
export function parseStatusPacket(raw:string):{receipts:StatusReceipt[];rejected:number;error?:string}{
 if(raw.length>64000)return {receipts:[],rejected:0,error:'Packet too large (64 KB maximum).'};
 let data:unknown;try{data=JSON.parse(raw);}catch{return {receipts:[],rejected:0,error:'Paste the complete Artuper status JSON packet.'};}
 if(!data||typeof data!=='object'||!('schema' in data)||data.schema!==SYNC_SCHEMA||!('events' in data)||!Array.isArray(data.events)||data.events.length>100)return {receipts:[],rejected:0,error:'Unsupported schema or more than 100 events.'};
 const receipts:StatusReceipt[]=[];let rejected=0;
 for(const row of data.events){
   if(!row||typeof row!=='object'){rejected++;continue;}
   const {id,artist,track,label,status,occurredAt,source}=row;
   const time=typeof occurredAt==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(occurredAt)?Date.parse(occurredAt):NaN;
   if(typeof id!=='string'||!/^[-A-Za-z0-9:_.]{1,180}$/.test(id)||!clean(artist)||!clean(track)||!clean(label)||!statuses.has(status)||!Number.isFinite(time)||time<Date.parse('2020-01-01')||time>Date.now()+86400000||!['gmail','labelradar'].includes(source)){rejected++;continue;}
   receipts.push({id,artist:clean(artist),track:clean(track),label:clean(label),status,occurredAt:new Date(time).toISOString(),source,sourceUrl:sourceUrl(row.sourceUrl,source)});
 }
 return {receipts,rejected};
}
export function receiptIdentity(r:StatusReceipt){return r.source+':'+r.id;}
export function mergeInbox(current:InboxReceipt[],incoming:StatusReceipt[],receivedAt:string):InboxReceipt[]{
 const found=new Set(current.map(receiptIdentity)),facts=new Set(current.map(r=>[identity(r.artist),identity(r.track),identity(r.label),r.status,String(Date.parse(r.occurredAt))].join('|')));
 const rows=[...current];
 for(const r of incoming){const id=receiptIdentity(r),fact=[identity(r.artist),identity(r.track),identity(r.label),r.status,String(Date.parse(r.occurredAt))].join('|');if(found.has(id)||facts.has(fact))continue;found.add(id);facts.add(fact);rows.push({...r,state:'pending',receivedAt});}
 return rows.sort((a,b)=>b.occurredAt.localeCompare(a.occurredAt));
}
export type ReceiptMatch={kind:'matched';row:RadarSubmission;status:RadarStatus}|{kind:'review';reason:string};
const allowed:Partial<Record<RadarStatus,RadarStatus[]>>={submitted:['shortlisted','passed','chat','signing-request'],shortlisted:['passed','chat','signing-request'],chat:['passed','signing-request'],'signing-request':['passed']};
export function matchReceipt(receipt:StatusReceipt,ledger:RadarSubmission[]):ReceiptMatch{
 if(receipt.status==='refund-notice')return {kind:'review',reason:'Verify the actual returned credits on LabelRadar. This notice does not change your balance.'};
 const matches=ledger.filter(s=>identity(s.artist)===identity(receipt.artist)&&identity(s.track)===identity(receipt.track)&&identity(s.label)===identity(receipt.label));
 if(matches.length!==1)return {kind:'review',reason:matches.length?'Multiple possible submissions. Resolve manually.':'No uniquely recorded submission. Keep this notification as evidence.'};
 const row=matches[0];
 if(!row.submittedAt||row.status==='queued')return {kind:'review',reason:'Record the actual submission first; this notice cannot establish the date or charge.'};
 if(row.status===receipt.status)return {kind:'review',reason:'This status is already recorded.'};
 if(!allowed[row.status]?.includes(receipt.status))return {kind:'review',reason:'This event would overwrite or regress a later/terminal status. Review manually.'};
 const last=[row.submittedAt,row.updatedAt,...(row.events??[]).map(e=>e.at)].filter(Boolean).map(Date.parse).filter(Number.isFinite);
 if(last.length&&Date.parse(receipt.occurredAt)<Math.max(...last))return {kind:'review',reason:'The notification predates the latest recorded action. Review manually.'};
 return {kind:'matched',row,status:receipt.status};
}
export function applyReceipt(receipt:InboxReceipt,ledger:RadarSubmission[],appliedAt:string){
 if(receipt.state!=='pending')return {ledger,receipt};
 const match=matchReceipt(receipt,ledger);if(match.kind!=='matched')return {ledger,receipt};
 // Status import never changes submittedAt, credits, or signing/refund confirmations.
 const updated=ledger.map(s=>s.key===match.row.key?{...s,status:match.status,updatedAt:receipt.occurredAt,events:[...(s.events??[]),{at:receipt.occurredAt,status:match.status,note:'Reviewed '+receipt.source+' notification '+receipt.id+' on '+appliedAt}]}:s);
 return {ledger:updated,receipt:{...receipt,state:'applied' as const,appliedKey:match.row.key}};
}
export function parseHashPacket(hash:string):string|null{
 if(!hash.startsWith('#labelradar?'))return null;
 const value=new URLSearchParams(hash.slice('#labelradar?'.length)).get('events');if(value===null)return null;
 return value.length<=64000?value:'';
}
export function submissionHandoff(row:RadarSubmission){
 const fmt=(sec:number)=>Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
 return [row.artist+' — '+row.track,'Label: '+row.label,'Category: '+row.genre,'20-second clip: '+fmt(row.clipStart)+'–'+fmt(row.clipStart+20),'Planned direct credit cost: '+row.credits+' (check actual LabelRadar cost)','Official profile: '+row.url,'Open the full track on LabelRadar, verify current intake and confirm before spending credits.'].join('\n');
}
