import {useEffect,useState} from 'react';
import {analyzeAudio} from './audio';
import {makeAcousticProfile,acousticComparison,referenceKey,type AcousticReference,type AcousticProfile} from './acousticMatch';
import {safeWebUrl} from './labelResearch';
import type {PitchTrack} from './labelPitch';
export default function AcousticMatchPanel({tracks,patchTrack,refs,setRefs,labels,selected}:{tracks:PitchTrack[];patchTrack:(i:number,v:Partial<PitchTrack>)=>void;refs:AcousticReference[];setRefs:(v:AcousticReference[])=>void;labels:string[];selected:string}){
 const [label,setLabel]=useState(selected),[title,setTitle]=useState(''),[url,setUrl]=useState(''),[permission,setPermission]=useState(false),[busy,setBusy]=useState(''),[status,setStatus]=useState('');
 useEffect(()=>{if(selected)setLabel(selected)},[selected]);
 function persist(rows:AcousticReference[]){setRefs(rows);try{localStorage.setItem(referenceKey,JSON.stringify(rows));}catch{setStatus('Reference profile could not be saved in this browser.');}}
 async function measure(file:File,index?:number){
  if(busy)return;setBusy(index===undefined?'reference':String(index));setStatus('Analysing audio locally…');
  try{const report=await analyzeAudio(file),profile=makeAcousticProfile(report);
   if(!profile.active)throw new Error('Use an audible file at least 10 seconds long.');
   if(index!==undefined){patchTrack(index,{acoustic:profile,bpm:tracks[index].bpm??profile.bpm??undefined});setStatus('Demo acoustic profile ready.');}
   else{const name=title.trim()||file.name.replace(/\.[^.]+$/,'');persist([...refs,{id:crypto.randomUUID(),label,title:name,url:safeWebUrl(url),profile}]);setTitle('');setUrl('');setStatus('Reference profile added. Compare results below.');}
  }catch(e){setStatus(e instanceof Error?e.message:'Could not analyse this audio file.');}finally{setBusy('');}
 }
 const active=tracks.filter(t=>t.acoustic?.active).length;
 return <details className="studio-item-card"><summary><strong>Acoustic comparison</strong> · {active}/{tracks.length} demo profiles · {refs.length} references</summary>
  <p>Compare actual audio locally, not just genre labels. Add your own demos and lawfully acquired/local reference audio from a label. This measures tempo, tonal balance, section contrast and dynamics; it is not an AI listening verdict or an acceptance probability. No audio is fetched from the web or sent to a server.</p>
  {tracks.map((t,i)=><label key={i}>{t.title||'Demo '+(i+1)} · {t.acoustic?.active?'Profile ready':'No audio profile'}<input type="file" accept="audio/*,.wav,.mp3,.flac,.aif,.aiff" disabled={!!busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void measure(f,i);}}/></label>)}
  <hr/><h4>Add a catalogue reference</h4>
  <label>Label<select value={label} onChange={e=>setLabel(e.target.value)}><option value="">Select a label</option>{labels.map(n=><option key={n}>{n}</option>)}</select></label>
  <label>Reference release / artist<input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Artist – title"/></label>
  <label>Catalogue source URL (optional)<input type="url" value={url} onChange={e=>setUrl(e.target.value)} placeholder="Official release page"/></label>
  <label className="desk-check"><input type="checkbox" checked={permission} onChange={e=>setPermission(e.target.checked)}/> I have authorized access to this local reference file</label>
  <label>Reference audio<input type="file" accept="audio/*,.wav,.mp3,.flac,.aif,.aiff" disabled={!label||!permission||!!busy||refs.length>=100} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void measure(f);}}/></label>
  {status&&<p role="status">{status}</p>}
  {refs.filter(r=>!label||r.label===label).map(r=><div key={r.id} className="studio-item-card"><strong>{r.title}</strong><p><small>{r.label} · {r.profile.bpm??'—'} BPM{r.url&&<> · <a href={r.url} target="_blank" rel="noreferrer">Catalogue source</a></>}</small></p>
  <ul>{tracks.map((t,i)=>{const result=t.acoustic?acousticComparison(t.acoustic,r.profile):null;return <li key={i}>{t.title||'Track '+(i+1)} — {result?result.score+'/100 acoustic feature match'+(!result.tempoCompared?' (tempo unavailable)':''):'No comparable audio'}{result&&<small> · {result.components.map(c=>c.name+' '+c.score).join(' · ')}</small>}</li>})}</ul>
  <button className="workspace-button-secondary" disabled={!!busy} onClick={()=>persist(refs.filter(v=>v.id!==r.id))}>Remove reference profile</button></div>)}
 </details>;
}
