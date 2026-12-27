import {useEffect,useRef,useState} from 'react';
import {inferLead,classifyEvidence,verificationQueries,mergeEvidence,evidenceSummary,runSearch,writeEvidence,metadataFit,type WebHit,type EvidenceMap,type ResearchEvidence,type Lead} from './liveLabelResearch';
import {mergeResearch,parseResearch,researchStorageKey} from './labelResearch';
import {normalizeStyle} from './styleMatching';
import type {DirectoryEntry} from './outreachDirectory';
import type {ResearchQuery} from './labelRadarResearch';
import type {PitchTrack} from './labelPitch';
type Prospect=Lead&{hit:WebHit;query:string};
export default function LiveResearchPanel({queries,styles,directory,ranked,entry,tracks,evidence,setEvidence,imported,setImported,onReference}:{queries:ResearchQuery[];styles:string;directory:DirectoryEntry[];ranked:DirectoryEntry[];entry?:DirectoryEntry;tracks:PitchTrack[];evidence:EvidenceMap;setEvidence:(v:EvidenceMap)=>void;imported:DirectoryEntry[];setImported:(v:DirectoryEntry[])=>void;onReference?:(r:ResearchEvidence)=>void}){
 const [key,setKey]=useState(''),[mode,setMode]=useState('discovery'),[budget,setBudget]=useState(15),[batchSize,setBatchSize]=useState(5);
 const [busy,setBusy]=useState(false),[status,setStatus]=useState(''),[count,setCount]=useState(0),[total,setTotal]=useState(0),[hits,setHits]=useState<Prospect[]>([]),[more,setMore]=useState(30);
 const [completed,setCompleted]=useState<string[]>([]),[rawHits,setRawHits]=useState<WebHit[]>([]),[showRaw,setShowRaw]=useState(false);
 const ctl=useRef<AbortController|null>(null);
 useEffect(()=>()=>ctl.current?.abort(),[]);
 const known=new Set(directory.map(e=>normalizeStyle(e.name)));
 const prospects=hits.filter(p=>!known.has(normalizeStyle(p.name)));
 const plan=mode==='discovery'?queries.filter(q=>!completed.includes(q.query)).slice(0,budget).map(q=>({query:q.query,source:q.source,entry:undefined as DirectoryEntry|undefined})):
  (mode==='selected'?(entry?[entry]:[]):ranked.slice(0,batchSize)).flatMap(e=>verificationQueries(e,styles).map(q=>({...q,entry:e})));
 async function execute(){
  if(!key.trim().startsWith('tvly-')||!plan.length||busy)return;
  const controller=ctl.current=new AbortController(),batch=plan.slice();setBusy(true);setCount(0);setTotal(batch.length);setStatus('Starting live search…');
  const leadMap=new Map(hits.map(p=>[normalizeStyle(p.name),p])),rawMap=new Map(rawHits.map(r=>[r.url,r]));let nextEvidence={...evidence};let done=0;
  try{
   for(const job of batch){
    if(controller.signal.aborted)break;
    setStatus('Searching '+(job.entry?job.entry.name+' · ':'')+job.source+'…');
    const results=await runSearch(key,job.query,controller.signal);
    if(controller.signal.aborted)break;
    if(job.entry){const e=job.entry;const rows=results.flatMap(hit=>{const r=classifyEvidence(e,hit);return r?[r]:[]});nextEvidence={...nextEvidence,[e.name]:mergeEvidence(nextEvidence[e.name]??[],rows)};setEvidence(nextEvidence);writeEvidence(nextEvidence);}
    else{
     for(const hit of results){rawMap.set(hit.url,hit);const lead=inferLead(hit);if(lead&&!leadMap.has(normalizeStyle(lead.name)))leadMap.set(normalizeStyle(lead.name),{...lead,hit,query:job.query});}
     setHits([...leadMap.values()]);setRawHits([...rawMap.values()].slice(0,600));setCompleted(old=>[...old,job.query]);
    }
    done++;setCount(done);
   }
   setStatus(controller.signal.aborted?'Stopped after '+done+' searches. Partial results retained.':'Completed '+done+' searches. Review sources before sending.');
  }catch(e){setStatus(controller.signal.aborted?'Search stopped. Partial results retained.':(e instanceof Error?e.message:'Search failed.')+' Completed '+done+' searches before stopping.');}
  finally{setBusy(false);ctl.current=null;}
 }
 function add(rows:Prospect[]){
  const requested=rows.map(p=>({name:p.name,relatedStyles:styles.split(/[;,/]/).map(s=>s.trim()).filter(Boolean),url:p.url,evidenceUrl:p.hit.url,evidence:'Live search lead from “'+p.hit.title+'”. Search-query styles only; confirm actual catalogue and demo route.',submissionEvidenceUrl:p.kind==='portal'||p.kind==='contact'?p.url:'',submissionNotes:'Automatically discovered on '+new Date().toISOString().slice(0,10)+'; not verified.'}));
  const next=mergeResearch(imported,parseResearch(JSON.stringify(requested),''));setImported(next);try{localStorage.setItem(researchStorageKey,JSON.stringify(next));setStatus('Added '+rows.length+' candidate leads to local research.');}catch{setStatus('Leads added for this session; local storage failed.');}
 }
 return <div className="studio-item-card live-research">
  <h3>Automatic web research</h3><p>Search live public sources with a personal Tavily key. A basic search uses one credit; the free Researcher plan starts with 1,000 credits per month without a card. Results are evidence leads, not verified open inboxes.</p>
  <div className="desk-fields"><label>Session API key<input type="password" autoComplete="off" value={key} onChange={e=>setKey(e.target.value)} placeholder="tvly-… (not saved)" disabled={busy}/></label><div><a href="https://app.tavily.com/" target="_blank" rel="noreferrer">Get a free Tavily key</a><p><small>Never paste the key into a pitch, public repository or chat. Artuper forwards it only to Tavily for the requested search.</small></p></div></div>
  <label>Research mode<select value={mode} onChange={e=>setMode(e.target.value)} disabled={busy}><option value="discovery">Discover more labels</option><option value="selected">Verify selected label {entry?'— '+entry.name:''}</option><option value="batch">Verify top shortlist labels</option></select></label>
  {mode==='discovery'?<label>Search coverage<select value={budget} disabled={busy} onChange={e=>setBudget(Number(e.target.value))}><option value={5}>Quick scan — up to 5 searches</option><option value={15}>Balanced — up to 15 searches</option><option value={100}>Full plan — all remaining searches</option></select></label>:mode==='batch'?<label>Number of top-ranked labels<select disabled={busy} value={batchSize} onChange={e=>setBatchSize(Number(e.target.value))}><option value={5}>5 labels</option><option value={15}>15 labels</option><option value={30}>30 labels</option><option value={200}>Entire shortlist</option></select></label>:null}
  <p><small>{plan.length} search requests · approximately {plan.length} credits. Search terms include public label names and style/reference terms only, not artist demos, private links or audio. A full batch takes time; stop at any point.</small></p>
  <div className="workspace-inline-actions"><button className="workspace-button-primary" disabled={busy||!key.trim().startsWith('tvly-')||!plan.length} onClick={()=>void execute()}>{busy?'Research running…':'Run automatic research'}</button>{busy&&<button onClick={()=>ctl.current?.abort()}>Stop research</button>}{!busy&&mode==='discovery'&&completed.length>0&&<button onClick={()=>setCompleted([])}>Repeat discovery plan</button>}</div>
  {total>0&&<progress value={count} max={total} aria-label="Search progress"/>}{status&&<p role="status">{status}</p>}
  {hits.length>0&&<><h4>{prospects.length} new possible labels · {rawHits.length} unique search results</h4><p>Names and catalogue URLs are extracted from recognizable public label pages. Confirm identity, musical fit and current demo route. The genre filter remains a research hint.</p><button disabled={busy||!prospects.length} onClick={()=>add(prospects)}>Add all {prospects.length} new leads as unverified</button><div className="desk-query-list">{hits.slice(0,more).map(p=><div key={p.url}><strong>{p.name}</strong><p><small>{p.hit.title}</small></p><a href={p.url} target="_blank" rel="noreferrer">Open source</a>{known.has(normalizeStyle(p.name))?<small> · In directory</small>:<button disabled={busy} onClick={()=>add([p])}>Add lead</button>}</div>)}</div>{hits.length>more&&<button onClick={()=>setMore(v=>v+40)}>Show more candidates</button>}</>}
  {rawHits.length>0&&<details open={showRaw} onToggle={e=>setShowRaw(e.currentTarget.open)}><summary>All raw source links ({rawHits.length})</summary><p>Some release pages don't expose the label in the result title. Review these to find additional candidates.</p><ul>{rawHits.map(h=><li key={h.url}><a href={h.url} target="_blank" rel="noreferrer">{h.title||h.url}</a></li>)}</ul></details>}
  {Object.keys(evidence).length>0&&<details><summary>Verification runs: {Object.keys(evidence).length} labels</summary><ul>{Object.entries(evidence).map(([name,rows])=><li key={name}><strong>{name}</strong> · {evidenceSummary(rows)} · {rows.length} sources</li>)}</ul></details>}
  {entry&&<EvidenceDetails entry={entry} rows={evidence[entry.name]??[]} tracks={tracks} onReference={onReference}/>}
 </div>;
}
export function EvidenceDetails({entry,rows,tracks,onReference,onContact}:{entry:DirectoryEntry;rows:ResearchEvidence[];tracks:PitchTrack[];onReference?:(r:ResearchEvidence)=>void;onContact?:(r:ResearchEvidence,value:string,type:'email'|'form')=>void}){
 return <details className="studio-item-card"><summary><strong>Live evidence: {entry.name}</strong> · {evidenceSummary(rows)}</summary>{!rows.length?<p>No live verification yet. Choose “Verify selected label” in Automatic web research.</p>:rows.map(r=><div key={r.url} className="studio-item-card">
 <strong>{r.signal}</strong><p><a href={r.url} target="_blank" rel="noreferrer">{r.title||r.url}</a></p><small>{r.source} · Retrieved {r.checkedAt} · {r.kind}</small>
 {r.emails.length>0&&<p><strong>Public demo role address candidate:</strong> {r.emails.join(', ')} — open source and confirm exact address/policy before sending. Mailbox deliverability is not tested.</p>}{onContact&&r.emails.map(email=><button key={email} onClick={()=>onContact(r,email,'email')}>Use {email} as candidate</button>)}{onContact&&r.signal==='possible open intake'&&<button onClick={()=>onContact(r,r.url,'form')}>Use source as route candidate</button>}
 {r.snippet&&<p><small>Search excerpt: {r.snippet.slice(0,230)}</small></p>}
 {r.kind==='catalogue'&&<><ul>{tracks.map((t,i)=>{const fit=metadataFit(t.style,r.title+' '+(r.genres??[]).join(' ')+' '+(r.snippet??''),t.bpm,r.bpm);return <li key={i}>{t.title||'Demo '+(i+1)} · {fit.documented.length?'style words found: '+fit.documented.join(', '):'no explicit genre overlap in result'}{fit.proximity!==undefined?' · BPM difference '+fit.proximity:''}</li>})}</ul><button onClick={()=>onReference?.(r)}>Use catalogue source in pitch</button></>}
 </div>)}</details>;
}
