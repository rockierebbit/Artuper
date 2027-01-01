import {useEffect,useRef,useState} from 'react';
import {balanceAfter,linkReview,previousReview,type Account,isListeningResult,lookupResult,prepareImport,prepareDemo,remember,timecode,type ListeningResult} from './listening';
import type {PitchCampaign,PitchTrack} from './labelPitch';

const base='/api/listen/';
type Demo={audio:Blob;fingerprint:string;name:string;url:string};
type Props={campaign:PitchCampaign;start:(c:PitchCampaign)=>void;patchTrack:(i:number,p:Partial<PitchTrack>)=>void};
async function post(action:string,options:RequestInit={}){
  const r=await fetch(base+action,{method:'POST',redirect:'error',cache:'no-store',...options});
  if(!r.headers.get('content-type')?.includes('application/json'))throw Error('Audio service unavailable.');
  const data=await r.json();
  if(!r.ok)throw Error(data.error||'OpenRouter unavailable.');
  return data;
}
const message=(e:unknown)=>e instanceof Error?e.message:'Request failed.';
const route=()=>new URLSearchParams(location.hash.split('?')[1]).get('listen');
const keyOf=(artist:string,t:PitchTrack)=>JSON.stringify([artist,t.title,t.link]);
export default function ListeningPanel({campaign,patchTrack,start}:Props){
  const {artist,tracks}=campaign;
  const [open,setOpen]=useState(()=>!!route());
  const [account,setAccount]=useState<Account|null>(null);
  const [busy,setBusy]=useState('');
  const [notice,setNotice]=useState(()=>route()==='failed'?'Connection cancelled or expired. Please reconnect.':'');
  const [index,select]=useState(0);
  const [demo,setDemo]=useState<Demo|null>(null);
  const [duration,setDuration]=useState(0);
  const [imported,setImported]=useState<Record<string,ListeningResult>>({});
  const [known,setKnown]=useState<ListeningResult|null>(null);
  const [approved,approve]=useState(false);
  const [stop,setStop]=useState(0);
  const player=useRef<HTMLAudioElement>(null);
  const section=useRef<HTMLElement>(null);
  const seq=useRef(0);
  const running=useRef(false);
  const i=tracks[index]?index:0,t=tracks[i],id=keyOf(artist,t);
  const saved=open&&!demo&&!imported[id]?previousReview(artist,t.title):null;
  const candidate=demo?known:imported[id]??saved;
  const report=candidate&&(!t.acoustic?.duration||Math.abs(t.acoustic.duration-candidate.duration)<3)?candidate:undefined;
  const notes=report?.report;
  const valid=duration>=20&&duration<=600;
  const matching=!t.acoustic?.duration||Math.abs(t.acoustic.duration-duration)<3;
  const unique=!!t.title.trim()&&tracks.filter(x=>x.title.trim().toLowerCase()===t.title.trim().toLowerCase()).length===1;

  useEffect(()=>{
    if(route()){
      section.current?.scrollIntoView();
      history.replaceState(history.state,'','#label-desk');
    }
    if(!open)return;
    let active=true;
    post('status').then(data=>{if(active)setAccount(data);}).catch(e=>{if(active){setAccount({connected:false});setNotice(message(e));}});
    return ()=>{active=false;};
  },[open]);
  useEffect(()=>{
    if(!open||!account?.connected||account.remaining!==undefined||busy)return;
    let active=true;
    const timer=window.setTimeout(()=>{post('status').then(data=>{if(active)setAccount(data);}).catch(()=>{});},15000);
    return ()=>{active=false;window.clearTimeout(timer);};
  },[open,account?.connected,account?.remaining,busy]);
  useEffect(()=>()=>{if(demo)URL.revokeObjectURL(demo.url);},[demo]);
  useEffect(()=>{
    seq.current++;setDemo(null);setDuration(0);setKnown(null);approve(false);setStop(0);
  },[id,i]);
  async function pick(file?:File){
    const n=++seq.current;
    setDemo(null);setKnown(null);setDuration(0);setStop(0);approve(false);setNotice('');
    if(!file)return;
    try{
      const data=await prepareDemo(file);
      if(seq.current!==n)return;
      const cached=lookupResult(data.fingerprint);
      setDemo({...data,name:file.name,url:URL.createObjectURL(data.audio)});
      setKnown(cached??(imported[id]?.fingerprint===data.fingerprint?imported[id]:null));
      if(cached){
        setNotice('Saved result for this exact file. No new charge.');
        const simple=(v:string)=>v.toLowerCase().replace(/[^a-z0-9]/g,'');
        if(unique&&simple(t.title).length>=4&&simple(file.name).includes(simple(t.title))){
          try{linkReview(artist,t.title,data.fingerprint);}catch{/* File cache remains accessible. */}
        }
      }
    }catch(e){if(n===seq.current)setNotice(message(e));}
  }
  async function analyse(){
    if(!demo||!account?.connected||running.current||!valid||!approved||!unique||!matching||known?.model==='openai/gpt-6.3-astra')return;
    running.current=true;
    const n=seq.current;
    setBusy('Checking your OpenRouter session…');setNotice('');
    try{
      const cached=lookupResult(demo.fingerprint);
      if(cached){setKnown(cached);setNotice('Saved result for this exact file. No new charge.');return;}
      const status:Account=await post('status');
      setAccount(status);
      if(!status.connected||status.remaining===0)throw Error('Session expired or credit limit reached.');
      if(seq.current!==n)return;
      setBusy('Listening to the full track… Keep this page open.');
      const data=await post('analyse',{headers:{'X-Duration':String(duration),'Content-Type':'audio/mpeg'},body:demo.audio,signal:AbortSignal.timeout(180000)});
      const item:ListeningResult={...data,duration,fingerprint:demo.fingerprint};
      if(!isListeningResult(item))throw Error('Invalid report. Check OpenRouter activity before retrying.');
      if(seq.current===n)setKnown(item);
      try{remember(item);linkReview(artist,t.title,item.fingerprint);}catch{setNotice('The report is visible but could not be saved in this browser.');}
      setAccount({connected:true});
      try{setAccount(balanceAfter(status,await post('status'),item.cost));}catch{/* The completed report remains available. */}
    }catch(e){if(message(e).includes('session'))setAccount({connected:false});setNotice(message(e)+' No automatic retry.');}
    finally{setBusy('');running.current=false;approve(false);}
  }
  async function importFile(file:File){
    try{
      if(file.size>300000)throw Error();
      const {campaign:next,items}=prepareImport(await file.text(),campaign);
      if(next!==campaign){
        if(!window.confirm('Start an empty campaign for '+next.artist+' with '+items.length+' demo titles? Styles and release status will stay unconfirmed.'))return;
        start(next);
      }
      const results:Record<string,ListeningResult>={};
      for(const row of items)results[keyOf(next.artist,next.tracks[row.i])]=row.item;
      setImported(results);select(items[0].i);await pick();
      setNotice(items.length+' imported listening reports. Review one track at a time. Your styles have not changed.');
    }catch{setNotice('Import skipped. Check the report format, artist and unique track titles.');}
  }
  const styles=notes?.styles.join(' / ');
  return <section ref={section} className="desk-section listen" aria-label="Audio review">
    <div className="desk-heading"><h2>Listen with Astra</h2>
      <button className="workspace-button-secondary" onClick={()=>setOpen(!open)} aria-expanded={open} disabled={!!busy}>{open?'Close':'Review a track'}</button>
    </div>
    {!open?<small>Optional full-track analysis · styles, a 20-second preview and a pitch for labels and DJs.</small>:<>
      <div className="studio-item-card listen-account">
        <div><strong>{account?.connected?'Connected to OpenRouter':'OpenRouter · GPT-6.3 Astra'}</strong>
          <p>{account?.connected?(account.remaining!=null?'Key limit remaining · $'+account.remaining.toFixed(3):account.remaining===undefined?'Refreshing the key limit…':'Check your key limit in OpenRouter.'):'Connect before selecting an MP3. We suggest a $1 key limit and one-hour expiry. Review both in OpenRouter.'}</p>
          <a target="_blank" rel="noreferrer" href="https://openrouter.ai/settings/keys">Manage or revoke keys</a>
        </div>
        {account?.connected?<button className="workspace-button-secondary" disabled={!!busy} onClick={async()=>{
          try{setAccount(await post('disconnect'));approve(false);setNotice('Signed out here. You can revoke the key in OpenRouter.');}catch(e){setNotice(message(e));}
        }}>Disconnect</button>:<form method="post" action={base+'connect'}><button className="workspace-button-primary" disabled={!!busy||!account||!!demo}>Connect OpenRouter</button></form>}
      </div>
      <div className="desk-fields">
        <label>Campaign track<select disabled={!!busy} value={i} onChange={e=>{select(Number(e.target.value));setNotice('');}}>
          {tracks.map((x,j)=><option key={j} value={j}>{x.title||'Track '+(j+1)}{imported[keyOf(artist,x)]?' · notes':''}</option>)}
        </select></label>
        <label>Full MP3 · up to 18 MiB, 10 min<input key={id} type="file" accept=".mp3,audio/mpeg" disabled={!!busy||!unique} onChange={e=>{void pick(e.target.files?.[0]);e.target.value='';}}/></label>
      </div>
      {!unique&&<p>Add a unique track title in Your demos below.</p>}
      {!account?.connected&&demo&&<small>Remove the file to connect. OpenRouter sign-in reloads this page.</small>}
      <details><summary>Import listening notes · no API charge</summary>
        <label>Artuper listening JSON<input type="file" accept=".json,application/json" disabled={!!busy} onChange={e=>{const f=e.target.files?.[0];if(f)void importFile(f);e.target.value='';}}/></label>
        <small>Matches your artist and titles or starts a blank campaign from a report. Imported notes stay in this tab until you leave the desk.</small>
      </details>
      {demo&&<>
        <div className="desk-heading"><strong>{demo.name}</strong><button disabled={!!busy} onClick={()=>void pick()}>Remove file</button></div>
        <audio ref={player} key={demo.url} controls preload="metadata" src={demo.url} onError={()=>{setDuration(0);setNotice('This file cannot be played. Try a different MP3.');}} onLoadedMetadata={e=>setDuration(Math.floor(e.currentTarget.duration))}
          onTimeUpdate={e=>{if(stop&&e.currentTarget.currentTime>=stop){e.currentTarget.pause();setStop(0);}}}/>
        {duration>0&&!valid&&<p>Choose an MP3 lasting 20 seconds to 10 minutes.</p>}
        {duration>0&&!matching&&<p>Duration differs from this demo’s saved audio profile. Check the track and version.</p>}
        {valid&&matching&&known?.model!=='openai/gpt-6.3-astra'&&<>
          <label className="desk-check"><input type="checkbox" checked={approved} disabled={!!busy} onChange={e=>approve(e.target.checked)}/>
            I confirm this is “{t.title}”. Send this full MP3 through Artuper to OpenRouter and its model provider for one paid analysis. No private links or contacts are included.</label>
          <div className="workspace-inline-actions"><button className="workspace-button-primary" onClick={analyse} disabled={!approved||!account?.connected||account.remaining===0||!!busy}>Analyse with Astra · {timecode(duration)}</button>
          <small>Results are saved on this device. No automatic retries.</small></div>
        </>}
      </>}
      {(notice||busy)&&<p role="status" className="desk-warning">{busy||notice}</p>}
      {candidate&&!report&&<p>The saved duration differs from this report. Check the track version.</p>}
      {report&&notes&&<div className="studio-item-card listen-report">
        <div className="desk-heading"><strong>{t.title} · {report.model==='imported'?'Imported notes':'GPT-6.3 Astra'}</strong>
          <small>{timecode(report.duration)}{report.cost!=null?' · $'+report.cost.toFixed(4):''}</small></div>
        {saved&&<small>Previous analysis for this artist and title. Select the MP3 to verify the version and play the excerpt.</small>}
        <h3>{styles}</h3>
        <p>{notes.evidence}</p><small>{notes.caveat}</small>
        <strong>Preview · {timecode(notes.start)} – {timecode(notes.start+20)}</strong>
        <p>{notes.reason}</p>
        {demo&&matching&&valid&&<button className="workspace-button-secondary" onClick={()=>{const a=player.current;if(a){a.currentTime=notes.start;setStop(notes.start+20);void a.play().catch(()=>setNotice('Use the audio player to preview.'));}}}>Play 20 seconds</button>}
        <p><strong>Current styles · </strong>{t.style||'None'}</p>
        <p><strong>Pitch suggestion · </strong>{notes.pitch}</p>
        <div className="workspace-inline-actions">
          <button className="workspace-button-primary" disabled={!!busy||!!saved||!unique||notes.styles.includes('Other')||!styles||(t.confirmed&&styles===t.style)||!!demo&&!matching}
            onClick={()=>{patchTrack(i,{style:styles,confirmed:true});setNotice('Styles confirmed for '+t.title+'. Label and DJ matches now use these styles.');}}>Confirm styles for matching</button>
          <button className="workspace-button-secondary" onClick={async()=>{try{await navigator.clipboard.writeText(notes.pitch);setNotice('Pitch copied.');}catch{setNotice('Select and copy the pitch above.');}}}>Copy pitch</button>
        </div>
        <small>Confirming replaces the styles for this track only. It never sends a message.</small>
      </div>}
    </>}
  </section>;
}
