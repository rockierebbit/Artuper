import {useEffect,useState,useRef} from 'react';
import {analyzeVibeFile} from './localVibeAnalysis';
import LibraryScannerPanel from './LibraryScannerPanel';
import ContextualVibePanel from './ContextualVibePanel';
import {mergeReference,MAX_LIBRARY_FILES} from './libraryImport';
import {acousticComparison,referenceKey,type AcousticReference,type AcousticProfile} from './acousticMatch';
import {catalogueSeed,readCatalogueReferences,mergeCatalogueReferences} from './catalogueVibe';
import {labelKey} from './acousticMatch';
import {safeWebUrl} from './labelResearch';
import type {PitchTrack} from './labelPitch';
export default function AcousticMatchPanel({tracks,patchTrack,refs,setRefs,labels,selected}:{tracks:PitchTrack[];patchTrack:(i:number,v:Partial<PitchTrack>)=>void;refs:AcousticReference[];setRefs:(v:AcousticReference[])=>void;labels:string[];selected:string}){
 const [useAI,setUseAI]=useState(true),abort=useRef<AbortController|null>(null);
 useEffect(()=>()=>abort.current?.abort(),[]);
 const [label,setLabel]=useState(selected),[title,setTitle]=useState(''),[artist,setArtist]=useState(''),[released,setReleased]=useState(''),[url,setUrl]=useState(''),[permission,setPermission]=useState(false),[busy,setBusy]=useState(''),[status,setStatus]=useState('');
 useEffect(()=>{if(selected)setLabel(selected)},[selected]);
 function persist(rows:AcousticReference[]){try{localStorage.setItem(referenceKey,JSON.stringify(rows));setRefs(rows);}catch{throw new Error('Reference profile could not be saved. Export a backup and free local storage.');}}
 async function measure(file:File,index?:number){
  if(busy)return;setBusy(index===undefined?'reference':String(index));setStatus('Analysing audio locally…');
  const controller=new AbortController();abort.current=controller;
  try{const {profile,clips,warning}=await analyzeVibeFile(file,{useAI,hooks:index!==undefined,progress:setStatus,signal:controller.signal});
   if(!profile.active)throw new Error('Use an audible file at least 10 seconds long.');
   if(index!==undefined){patchTrack(index,{acoustic:profile,radarClips:clips,bpm:profile.tempoReliable?profile.bpm??tracks[index].bpm:tracks[index].bpm});setStatus(warning??(profile.semantic?'Demo CLAP + technical profile and hooks ready.':'Demo technical profile and hooks ready.'));}
   else{const name=title.trim()||file.name.replace(/\.[^.]+$/,'');persist(mergeReference(refs,{id:crypto.randomUUID(),label,title:name,artist:artist.trim()||undefined,released:released||undefined,url:safeWebUrl(url),profile}));setTitle('');setArtist('');setReleased('');setUrl('');setStatus(warning??'Reference profile saved. Compare results below.');}
  }catch(e){setStatus(e instanceof Error?e.message:'Could not analyse this audio file.');}finally{setBusy('');}
 }
 const catalogueOptions=mergeCatalogueReferences([...catalogueSeed,...readCatalogueReferences()]).filter(r=>labelKey(r.label)===labelKey(label));
 const active=tracks.filter(t=>t.acoustic?.active).length;
 return <><details className="studio-item-card"><summary><strong>Acoustic comparison</strong> · {active}/{tracks.length} demo profiles · {refs.length} references</summary>
  <label className="desk-check"><input type="checkbox" checked={useAI} disabled={!!busy} onChange={e=>setUseAI(e.target.checked)}/> Include local CLAP similarity (model download on first use)</label>{busy&&<button onClick={()=>abort.current?.abort()}>Stop analysis</button>}<p>Compare actual audio locally, not just genre labels. Add your own demos and lawfully acquired/local reference audio from a label. This measures tempo, spectral texture, tonal focus/noise balance, pulse, transients, section contrast and dynamics; it is not an AI listening verdict or an acceptance probability. No audio is fetched from the web or sent to a server.</p>
  {tracks.map((t,i)=><label key={i}>{t.title||'Demo '+(i+1)} · {t.acoustic?.semantic?'CLAP + technical ready':t.acoustic?.active?'Technical profile ready':'No audio profile'}<input type="file" accept="audio/*,.wav,.mp3,.flac,.aif,.aiff" disabled={!!busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void measure(f,i);}}/></label>)}
  <hr/><h4>Add a catalogue reference</h4><p>For a useful catalogue profile, aim for 5–10 recent, distinct tracks across several artists. A minimum of 3 recent rich profiles with release sources across 2 independent artist credit groups is needed for evidence-gated credit recommendations.</p>
  <label>Label<select value={label} onChange={e=>setLabel(e.target.value)}><option value="">Select a label</option>{labels.map(n=><option key={n}>{n}</option>)}</select></label>
  <label>Choose a sourced release (optional)<select value="" onChange={e=>{const r=catalogueOptions[Number(e.target.value)];if(e.target.value&&r){setTitle(r.title);setArtist(r.artist);setReleased(r.released);setUrl(r.url)}}}><option value="">Enter manually / choose release…</option>{catalogueOptions.map((r,i)=><option key={r.title+r.artist} value={i}>{r.artist} – {r.title}</option>)}</select></label><label>Reference track title<input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Track title"/></label>
  <div className="desk-fields"><label>Artist<input value={artist} onChange={e=>setArtist(e.target.value)} placeholder="Release artist"/></label><label>Release date<input type="date" value={released} onChange={e=>setReleased(e.target.value)}/></label></div><label>Catalogue source URL (optional)<input type="url" value={url} onChange={e=>setUrl(e.target.value)} placeholder="Official release page"/></label>
  <label className="desk-check"><input type="checkbox" checked={permission} onChange={e=>setPermission(e.target.checked)}/> I have authorized access to this local reference file</label>
  <label>Reference audio<input type="file" accept="audio/*,.wav,.mp3,.flac,.aif,.aiff" disabled={!label||!permission||!!busy||refs.length>=MAX_LIBRARY_FILES} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void measure(f);}}/></label>
  {status&&<p role="status">{status}</p>}
  {refs.filter(r=>!label||r.label===label).map(r=><div key={r.id} className="studio-item-card"><strong>{r.title}</strong><p><small>{r.label} · {r.artist??"Artist not recorded"} · {r.released??"Date not recorded"} · {r.profile.semantic?"CLAP + technical":r.profile.texture?"Rich technical profile":"Legacy basic profile"} · {r.profile.bpm??'—'} BPM{r.url&&<> · <a href={r.url} target="_blank" rel="noreferrer">Catalogue source</a></>}</small></p>
  <ul>{tracks.map((t,i)=>{const result=t.acoustic?acousticComparison(t.acoustic,r.profile):null;return <li key={i}>{t.title||'Track '+(i+1)} — {result?result.score+'/100 '+(result.semanticScore!==null?'CLAP + acoustic similarity':'technical feature match')+(!result.tempoCompared?' (tempo unavailable)':''):'No comparable audio'}{result&&<small> · {result.components.map(c=>c.name+' '+c.score).join(' · ')}</small>}</li>})}</ul>
  <button className="workspace-button-secondary" disabled={!!busy} onClick={()=>{try{persist(refs.filter(v=>v.id!==r.id))}catch(e){setStatus(e instanceof Error?e.message:String(e))}}}>Remove reference profile</button></div>)}
 </details><LibraryScannerPanel refs={refs} setRefs={setRefs} labels={labels}/><ContextualVibePanel tracks={tracks} refs={refs} labels={labels}/></>;
}
