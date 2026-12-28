import {useEffect,useRef,useState} from 'react';
import {parseStatusPacket,parseHashPacket,receiptLabels,receiptIdentity,matchReceipt,submissionHandoff,type InboxReceipt,type StatusReceipt} from './radarSync';
import type {RadarSubmission} from './radarAssistant';

type Props={ledger:RadarSubmission[];inbox:InboxReceipt[];onImport:(rows:StatusReceipt[])=>void;onApply:(id:string)=>void;onReviewed:(id:string)=>void};
export default function RadarSyncPanel({ledger,inbox,onImport,onApply,onReviewed}:Props){
 const [packet,setPacket]=useState('');
 const [message,setMessage]=useState('');
 const [showReviewed,setShowReviewed]=useState(false);
 const handled=useRef<string|null>(null);
 const pending=packet.trim()?parseStatusPacket(packet):null;
 useEffect(()=>{
  const handle=()=>{const raw=parseHashPacket(location.hash);if(raw===null||raw===handled.current)return;handled.current=raw;setPacket(raw);history.replaceState(null,'',location.pathname+location.search+'#labelradar');requestAnimationFrame(()=>document.getElementById('radar-sync')?.scrollIntoView({block:'start'}));};
  handle();window.addEventListener('hashchange',handle);return()=>window.removeEventListener('hashchange',handle);
 },[]);
 const next=ledger.find(s=>s.status==='queued');
 async function copy(){if(!next)return;try{await navigator.clipboard.writeText(submissionHandoff(next));setMessage('Prepared submission details copied. No demo sent.');}catch{setMessage('Clipboard unavailable; select the submission details below.');}}
 return <section className="desk-section" id="radar-sync">
  <div className="desk-heading"><h2>LabelRadar integration</h2><a href="https://help.labelradar.com/hc/en-us/articles/28302631289108-Open-a-Ticket" target="_blank" rel="noopener noreferrer">Official support</a></div>
  <div className="desk-stats"><span><strong>Pending</strong>Official API access</span><span><strong>Ready</strong>Notification import</span><span><strong>{inbox.filter(r=>r.state==='pending').length}</strong>Notifications to review</span></div>
  <p>No official artist API is configured. Artuper does not ask for your LabelRadar password or cookies. Use the official submission pages; import reports from email monitoring to update your local submission history.</p>
  {next&&<div className="studio-item-card"><h3>Next planned submission</h3><p><strong>{next.label}</strong> · {next.track} · {next.genre}</p><div className="workspace-inline-actions"><button onClick={()=>void copy()}>Copy submission details</button><a href={next.url} target="_blank" rel="noopener noreferrer">Open LabelRadar</a></div><details><summary>View handoff details</summary><textarea readOnly value={submissionHandoff(next)} rows={6}/></details></div>}
  <details open={packet!==''||undefined}><summary>Import notifications from Gmail / LabelRadar</summary><div className="studio-item-card">
   <p>Paste a status report produced by the email monitor, or open its import link. No mailbox permissions or credentials are requested. Reports are read locally and must be reviewed before changing statuses.</p>
   <label>Artuper status report (JSON)<textarea rows={5} value={packet} onChange={e=>setPacket(e.target.value.slice(0,64001))} placeholder={'{"schema":"artuper.labelradar.events.v1","events":[…]}'}/></label>
   {pending&&(pending.error?<p role="status">{pending.error}</p>:<><p>{pending.receipts.length} valid event(s) · {pending.rejected} rejected</p><ul>{pending.receipts.slice(0,15).map(r=><li key={receiptIdentity(r)}>{r.label} — {r.track}: {receiptLabels[r.status]} ({r.occurredAt.slice(0,10)})</li>)}</ul></>)}
   <button disabled={!pending?.receipts.length} onClick={()=>{onImport(pending?.receipts??[]);setPacket('');setMessage('Imported into the review inbox. No submission or credit change has been made.');}}>Import into review inbox</button>
  </div></details>
  {message&&<p role="status">{message}</p>}
  {inbox.length>0&&<><label className="desk-check"><input type="checkbox" checked={showReviewed} onChange={e=>setShowReviewed(e.target.checked)}/> Show reviewed notifications</label>
   {inbox.filter(r=>showReviewed||r.state==='pending').map(r=>{const match=matchReceipt(r,ledger);return <article className="studio-item-card" key={receiptIdentity(r)}><div className="desk-heading"><h3>{r.label}</h3><span>{r.occurredAt.slice(0,10)}</span></div><p>{r.artist} · {r.track}</p><strong>{receiptLabels[r.status]}</strong><small>{r.source==='gmail'?'Email report':'Platform report'} · {r.state}</small>{r.sourceUrl&&<a href={r.sourceUrl} target="_blank" rel="noopener noreferrer">Review source</a>}
    {r.state==='pending'&&<><p>{match.kind==='matched'?'Matches '+match.row.label+' / '+match.row.track+'. Review the original notification first.':match.reason}</p><div className="workspace-inline-actions"><button disabled={match.kind!=='matched'} onClick={()=>onApply(receiptIdentity(r))}>Apply verified status</button><button onClick={()=>onReviewed(receiptIdentity(r))}>Mark reviewed without change</button></div></>}
   </article>})}</>}
  <p><small>Credit refunds and contracts are never confirmed from a report alone. The bridge does not spend credits, submit audio or read your LabelRadar account.</small></p>
 </section>;
}
