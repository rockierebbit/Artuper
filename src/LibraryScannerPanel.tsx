import {complete} from './labelModels';
import {useEffect,useRef,useState} from 'react';
import {referenceKey,type AcousticReference} from './acousticMatch';
import {catalogueSeed,readCatalogueReferences,mergeCatalogueReferences} from './catalogueVibe';
import {AUDIO_FILE,MAX_LIBRARY_FILES,inspectFileTags,resolveDraft,referenceIdentity,mergeReference,makeReferenceBackup,importReferenceBackup,type ReferenceDraft} from './libraryImport';
import {downloadText,saveLocal} from './contactTracker';
import {analyzeVibeFile} from './localVibeAnalysis';
import {diagnoseClap} from './clapClient';
import {benchmarkVibe} from './vibeBenchmark';
type Row=ReferenceDraft&{id:number;file:File;selected:boolean;status:'pending'|'ready'|'technical'|'error'|'skipped';note?:string};
const accept='audio/*,.wav,.mp3,.flac,.aif,.aiff,.m4a,.aac,.ogg,.opus';
const errors=(e:unknown)=>e instanceof Error?e.message:String(e);
export default function LibraryScannerPanel({refs,setRefs,labels}:{refs:AcousticReference[];setRefs:(r:AcousticReference[])=>void;labels:string[]}){
 const [rows,setRows]=useState<Row[]>([]),[busy,setBusy]=useState(''),[permission,setPermission]=useState(false),[useAI,setUseAI]=useState(true),[notice,setNotice]=useState(''),[page,setPage]=useState(0),[filter,setFilter]=useState(''),[benchmark,setBenchmark]=useState<ReturnType<typeof benchmarkVibe>|null>(null);
 const directory=useRef<HTMLInputElement>(null),abort=useRef<AbortController|null>(null),mounted=useRef(true);
 useEffect(()=>{directory.current?.setAttribute('webkitdirectory','');mounted.current=true;return()=>{mounted.current=false;abort.current?.abort();}},[]);
 const knownLabels=[...new Set([...labels,...refs.map(r=>r.label)])].sort();
 function persist(next:AcousticReference[]){if(next.length>MAX_LIBRARY_FILES||!saveLocal(referenceKey,next))throw new Error('Local library storage is full. Export the backup before adding more references.');setRefs(next);setBenchmark(null);}
 async function scan(files:FileList|null){
  if(!files||busy)return;const found=[...Array.from(files)].filter(f=>AUDIO_FILE.test(f.name)),batch=found.slice(0,MAX_LIBRARY_FILES);
  if(!batch.length){setNotice('No supported audio files found.');return;}
  setBusy('Reading local tags');setPage(0);setFilter('');const controller=new AbortController();abort.current=controller;const catalog=mergeCatalogueReferences([...catalogueSeed,...readCatalogueReferences()]),next:Row[]=[];
  try{for(let i=0;i<batch.length;i++){if(controller.signal.aborted)break;const f=batch[i];let tags={};let note='';try{tags=await inspectFileTags(f)}catch{note='Tags unreadable; check filename and label.'}
    const draft=resolveDraft(f.name,tags,knownLabels,catalog);next.push({...draft,id:i,file:f,selected:!!draft.label&&!!draft.artist,status:'pending',note});
    if(i%10===0||i===batch.length-1)setNotice('Reading tags '+(i+1)+'/'+batch.length+'…');
   }
   if(mounted.current){setRows(next);setNotice(next.length+' audio files found · '+next.filter(r=>r.selected).length+' with proposed label and artist. '+(found.length>batch.length?'Limited to 500; scan remaining files separately. ':'')+'Review the proposed assignments before analysis.');}
  }finally{if(mounted.current)setBusy('');}
 }
 function change(id:number,patch:Partial<Row>){setRows(old=>old.map(r=>r.id===id?{...r,...patch}:r));}
 async function analyse(){
  if(!permission||busy)return;
  const batch=rows.filter(r=>r.selected&&r.label.trim()&&r.artist.trim()&&r.title.trim()&&r.status!=='ready');
  if(!batch.length){setNotice('Select at least one identified, authorized reference with label, artist and title.');return;}
  const controller=new AbortController();abort.current=controller;setBusy('Analysing library');let local=[...refs],done=0,failed=0,limited=0;
  try{for(const r of batch){
    if(controller.signal.aborted)break;
    const existing=local.find(v=>referenceIdentity(v.label,v.artist??'',v.title)===referenceIdentity(r.label,r.artist,r.title));
    if(existing&&(!useAI||existing.profile.semantic&&complete(existing.profile))){change(r.id,{status:'skipped',note:'Already in local reference library'});continue;}
    const validUrl=r.url.trim();if(validUrl&&!/^https:\/\//i.test(validUrl)){failed++;change(r.id,{status:'error',note:'Release source must be an HTTPS URL.'});continue;}
    try{
     const result=await analyzeVibeFile(r.file,{useAI,signal:controller.signal,progress:message=>setNotice((done+failed+1)+'/'+batch.length+' · '+r.title+' · '+message)});
     if(controller.signal.aborted)break;
     const ref:AcousticReference={id:crypto.randomUUID(),label:r.label.trim(),artist:r.artist.trim(),title:r.title.trim(),released:r.released||undefined,url:validUrl,profile:result.profile};
     const next=mergeReference(local,ref);persist(next);local=next;done++;
     if(result.warning)limited++;
     change(r.id,{status:result.profile.semantic?'ready':'technical',note:result.warning||'Saved local profile'});
     // Do not repeatedly download a broken model for every track; keep progress and stop for review.
     if(useAI&&result.warning){setNotice(result.warning+' Batch paused. Retry with CLAP or switch to technical features only.');return;}
    }catch(e){if(controller.signal.aborted)break;failed++;change(r.id,{status:'error',note:errors(e)});if(/storage is full/.test(errors(e))){setNotice(errors(e));return;}}
   }
   setNotice((controller.signal.aborted?'Stopped. ':'Finished. ')+done+' saved, '+failed+' failed, '+limited+' technical-only fallback. Existing profiles retained.');
  }finally{if(mounted.current)setBusy('');}
 }
 async function diagnostic(){if(busy)return;const controller=new AbortController();abort.current=controller;setBusy('Checking CLAP');try{const p=await diagnoseClap(setNotice,controller.signal);setNotice('CLAP diagnostic passed: '+p.windows.length+' valid 512-dimensional embedding. Test signal discarded; no reference created.');}catch(e){setNotice('CLAP diagnostic failed: '+errors(e));}finally{setBusy('');}}
 async function restore(file?:File){if(!file||busy)return;try{if(file.size>15*1024*1024)throw new Error('Backup too large.');const incoming=importReferenceBackup(await file.text());persist(incoming.reduce((a,r)=>mergeReference(a,r),[...refs]));setNotice(incoming.length+' valid reference profiles merged.');}catch(e){setNotice(errors(e));}}
 const displayed=rows.filter(r=>!filter||[r.label,r.title,r.artist,r.status].some(v=>v.toLowerCase().includes(filter.toLowerCase())));
 const selected=rows.filter(r=>r.selected&&r.label.trim()&&r.artist.trim()&&r.title.trim()&&r.status!=='ready').length;
 const aiCount=refs.filter(r=>r.profile.semantic).length;
 return <details className="studio-item-card"><summary><strong>DJ library scanner · CLAP</strong> · {refs.length} saved profiles · {aiCount} AI embeddings</summary>
  <p>Choose your authorized local DJ music. The browser reads tags and proposes labels; confirm them before comparing audio. Only derived profiles are saved on this device. The model weights are downloaded on demand; your audio is not uploaded.</p>
  <label className="desk-check"><input type="checkbox" checked={useAI} disabled={!!busy} onChange={e=>setUseAI(e.target.checked)}/> Use CLAP semantic embeddings (first use downloads model and runtime)</label>
  <div className="workspace-inline-actions"><button disabled={!!busy} onClick={()=>void diagnostic()}>Test CLAP model</button><button disabled={!!busy||!refs.length} onClick={()=>downloadText('artuper-acoustic-library.json',makeReferenceBackup(refs),'application/json')}>Export profile backup</button><button disabled={!!busy||aiCount<6} onClick={()=>setBenchmark(benchmarkVibe(refs))}>Benchmark similarity</button>{busy&&<button onClick={()=>abort.current?.abort()}>Stop after current stage</button>}</div>
  <div className="desk-fields"><label>Choose music folder<input ref={directory} type="file" multiple accept={accept} disabled={!!busy} onChange={e=>{void scan(e.currentTarget.files);e.currentTarget.value='';}}/></label><label>Choose audio files<input type="file" multiple accept={accept} disabled={!!busy} onChange={e=>{void scan(e.currentTarget.files);e.currentTarget.value='';}}/></label><label>Restore profile backup<input type="file" accept=".json,application/json" disabled={!!busy} onChange={e=>{void restore(e.currentTarget.files?.[0]);e.currentTarget.value='';}}/></label></div>
  {rows.length>0&&<><label>Filter scanned files<input value={filter} onChange={e=>{setFilter(e.target.value);setPage(0)}} placeholder="Label / artist / file status"/></label>
  <div className="workspace-inline-actions"><button disabled={!!busy} onClick={()=>setRows(old=>old.map(r=>({...r,selected:!!r.label&&!!r.artist&&!!r.title&&r.status!=='ready'})))}>Select identified files</button><button disabled={!!busy} onClick={()=>setRows(old=>old.map(r=>({...r,selected:false})))}>Clear selection</button></div>
  <p>{selected} selected · {rows.length} scanned · {rows.filter(r=>!r.label).length} missing label</p>
  <div className="desk-shortlist">{displayed.slice(page*12,page*12+12).map(r=><div key={r.id} className="studio-item-card">
   <label className="desk-check"><input type="checkbox" checked={r.selected} disabled={!!busy} onChange={e=>change(r.id,{selected:e.target.checked})}/><strong>{r.file.name}</strong></label>
   <small>{r.source==='catalogue'?'Matched sourced release':r.source==='file-tags'?'File tags — confirm label':r.source==='manual'?'Manual assignment':'Filename only — verify'} · {r.status} {r.note?' · '+r.note:''}</small>
   <div className="desk-fields"><label>Artist<input value={r.artist} disabled={!!busy} onChange={e=>change(r.id,{artist:e.target.value,source:'manual',url:'',status:'pending'})}/></label><label>Track title<input value={r.title} disabled={!!busy} onChange={e=>change(r.id,{title:e.target.value,source:'manual',url:'',status:'pending'})}/></label><label>Label<input list="library-labels" value={r.label} disabled={!!busy} onChange={e=>change(r.id,{label:e.target.value,source:'manual',url:'',status:'pending'})}/></label><label>Release date<input type="date" disabled={!!busy} value={r.released} onChange={e=>change(r.id,{released:e.target.value,source:'manual',status:'pending'})}/></label><label>Release source<input type="url" disabled={!!busy} value={r.url} onChange={e=>change(r.id,{url:e.target.value,source:'manual',status:'pending'})} placeholder="Optional verified source"/></label></div>
  </div>)}</div><datalist id="library-labels">{knownLabels.map(l=><option key={l} value={l}/>)}</datalist>
  <div className="workspace-inline-actions"><button disabled={!page} onClick={()=>setPage(v=>v-1)}>Previous</button><span>Page {page+1} / {Math.max(1,Math.ceil(displayed.length/12))}</span><button disabled={(page+1)*12>=displayed.length} onClick={()=>setPage(v=>v+1)}>Next</button></div>
  <label className="desk-check"><input type="checkbox" disabled={!!busy} checked={permission} onChange={e=>setPermission(e.target.checked)}/> I have authorized access to these reference files and reviewed their label assignments.</label>
  <button disabled={!!busy||!permission||!selected} onClick={()=>void analyse()}>Analyse {selected} selected files locally</button></>}
  {notice&&<p role="status">{notice}</p>}
  {benchmark&&<div className="studio-item-card"><h4>Artist-separated catalogue retrieval</h4>{benchmark.trials?<><p>{benchmark.trials} held-out tracks · {benchmark.testedLabels} tested labels / {benchmark.labels} sampled labels</p><p>Technical top-1: {benchmark.techTop1}/{benchmark.trials} · Technical + CLAP top-1: {benchmark.aiTop1}/{benchmark.trials} · CLAP alone: {benchmark.semanticTop1}/{benchmark.trials}</p><p>Technical top-3: {benchmark.techTop3}/{benchmark.trials} · Technical + CLAP top-3: {benchmark.aiTop3}/{benchmark.trials} · CLAP alone: {benchmark.semanticTop3}/{benchmark.trials}</p><p>Expected random top-1: {Math.round(benchmark.randomTop1*100)}% · top-3: {Math.round(benchmark.randomTop3*100)}% · average candidate labels: {benchmark.meanCandidateLabels.toFixed(1)}</p><small>Collaborations and credited remixers are excluded from the holdout's comparison pool. Correct source label retrieval is a validation proxy, not proven A&amp;R acceptance. Small samples and catalog selection may bias results.</small></>:<p>Not enough comparable data. Use at least 3 catalogues, with at least 3 distinct artists each, to hold out a track without artist overlap.</p>}</div>}
 </details>;
}
