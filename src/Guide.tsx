import {useEffect,useMemo,useRef,useState} from 'react';
import '@fontsource-variable/schibsted-grotesk';
import './guide.css';
import {analyzeAudio} from './audio';
import {logSubmission,loadLocal,saveLocal} from './contactTracker';
import {labelProfile} from './labelIntelligence';
import {labelRules,notesKey} from './labelPitch';
import type {MusicTags} from './genreInference';
import {blankGuide,cleanTitle,destination,guideKey,guideLabels,guideMessage,guideNotes,linkProblem,openTarget,readGuide,reason,steps,styleGroups,tierLabel,trackOrder,type GuideState} from './guideFlow';

type Props={classify:(file:File,progress:(message:string)=>void,isActive:()=>boolean,partial:(tags:MusicTags)=>void)=>Promise<MusicTags>};
const flat=Array.from({length:96},()=>.04);
const clock=(s:number)=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const day=(at:string|number)=>new Date(at).toLocaleDateString('en-GB',{day:'numeric',month:'long'});

function Waveform({peaks,progress}:{peaks:number[];progress:number}){
  const top=Math.max(...peaks,.15);
  return <svg className="guide-wave" viewBox="0 0 960 100" preserveAspectRatio="none" aria-hidden="true">
    {peaks.map((p,i)=>{const h=Math.max(3,(p/top)**2.4*96);return <rect key={i} x={i*10+2} y={50-h/2} width="6" height={h} rx="2" className={(i+.5)/peaks.length<=progress?'on':undefined}/>;})}
  </svg>;
}

export default function Guide({classify}:Props){
  const [state,setState]=useState<GuideState>(readGuide);
  const [files,setFiles]=useState<File[]>([]);
  const [busy,setBusy]=useState('');
  const [error,setError]=useState('');
  const [more,setMore]=useState(false);
  const [guess,setGuess]=useState('');
  const [copied,setCopied]=useState(false);
  const [opened,setOpened]=useState(false);
  const [current,setCurrent]=useState('');
  const [drag,setDrag]=useState(false);
  const alive=useRef(true),heading=useRef<HTMLHeadingElement>(null),first=useRef(true);
  const set=(change:Partial<GuideState>)=>{setError('');setState(s=>({...s,...change}));};
  useEffect(()=>{alive.current=true;return()=>{alive.current=false};},[]);
  useEffect(()=>{saveLocal(guideKey,state);},[state]);
  const {step,tracks,artist,styles,chosen,sent}=state;
  useEffect(()=>{if(first.current){first.current=false;return;}setError('');heading.current?.focus();window.scrollTo({top:0});},[step]);

  const rows=useMemo(()=>guideLabels(state),[tracks,styles,state.lead]);
  const open=rows.filter(r=>!sent[r.entry.name]);
  const picked=rows.filter(r=>chosen.includes(r.entry.name));
  const queue=picked.filter(r=>!sent[r.entry.name]);
  const active=queue.find(r=>r.entry.name===current)??queue[0];
  const sentRows=Object.entries(sent);
  const finished=step===4&&!queue.length;
  const reach=!tracks.length||!artist.trim()?0:!styles.length?1:!picked.length?2:linkProblem(state,picked.map(r=>r.entry))?3:4;
  const go=(to:number)=>set({step:to});

  async function add(input:FileList|null){
    const list=Array.from(input??[]);
    if(!list.length||busy)return;
    if(tracks.length+list.length>3){setError('Artuper takes up to three tracks at a time. Choose your strongest ones.');return;}
    if(list.some(f=>f.size>200*1024*1024)){setError('Each file has to be under 200 MB.');return;}
    setError('');
    for(const file of list){
      setBusy('Listening to '+cleanTitle(file.name)+'…');
      try{
        const r=await analyzeAudio(file);
        if(!alive.current)return;
        setFiles(f=>[...f,file]);
        setState(s=>({...s,tracks:[...s.tracks,{title:cleanTitle(file.name),bpm:r.bpm??undefined,waveform:r.waveform.map(v=>Math.round(v*1000)/1000),duration:r.duration,link:''}]}));
      }catch{if(alive.current)setError('This file could not be read: '+file.name+'. Try a WAV or MP3.');}
    }
    if(alive.current)setBusy('');
  }
  function remove(index:number){
    setFiles(f=>f.length===tracks.length?f.filter((_,i)=>i!==index):f);
    setState(s=>({...s,tracks:s.tracks.filter((_,i)=>i!==index),lead:0,playlist:'',drafts:{}}));
  }
  const toggleStyle=(name:string)=>set({styles:styles.includes(name)?styles.filter(s=>s!==name):[...styles,name].slice(0,3),chosen:[],drafts:{}});
  const toggleLabel=(name:string)=>set({chosen:chosen.includes(name)?chosen.filter(n=>n!==name):[...chosen,name]});
  async function suggest(){
    if(!files[0])return;
    setGuess('Listening. The first time can take a few minutes…');
    try{
      const tags=await classify(files[0],()=>{},()=>alive.current,()=>{});
      if(alive.current)setGuess(tags.style==='Unclear'?'Artuper can’t tell. Pick what you would say to a friend.':'Artuper hears '+tags.style.replaceAll(' / ',', ')+'. It is often wrong about subgenres, so trust your ears.');
    }catch{if(alive.current)setGuess('The guess did not load. Pick what you would say to a friend.');}
  }
  const message=active?guideMessage(state,active.entry):{subject:'',body:''};
  const body=active?state.drafts[active.entry.name]??message.body:'';
  const target=active?openTarget(state,active.entry,message.subject,body):null;
  function next(){setCopied(false);setOpened(false);setCurrent('');}
  function markSent(){
    if(!active)return;
    const {entry}=active,at=new Date().toISOString(),notes=guideNotes(state,entry,true),to=destination(entry);
    const saved=logSubmission({kind:'Label',name:entry.name,artist,tracks:trackOrder(state,entry).map(i=>tracks[i].title),channel:to.channel,destination:to.value,source:to.source,subject:message.subject,sentAt:at,followupAllowed:!!notes.followupAllowed});
    if(!saved){setError('Your browser would not save this. Write down that you sent it to '+entry.name+'.');return;}
    const records=loadLocal<Record<string,unknown>>(notesKey,{});
    saveLocal(notesKey,{...records,[entry.name]:{notes,stage:'sent',sentAt:at,subject:message.subject,body}});
    set({sent:{...sent,[entry.name]:at}});next();
  }
  const peaks=tracks[state.lead]?.waveform??flat;
  const progress=!tracks.length?0:finished?1:(step+.5)/steps.length;

  const titles=['Which tracks do you want to send?','What does your music sound like?','Who should hear it?','Where can they listen?',finished?(sentRows.length?'Your demos are out':'Nothing left to send'):'Send it to '+(active?.entry.name??'')];
  const leads=[
    'Add one to three finished, unreleased tracks. They stay on your computer.',
    'Pick up to three. Artuper uses this to find labels that release the same thing.',
    'These labels list your styles and have a way to send demos. Start with three to six.',
    tracks.length>1?'Upload to SoundCloud as private, then paste the share link for each track.':'Upload to SoundCloud, set the track to private, then paste the share link here.',
    finished?(sentRows.length?'Replies often take weeks. You will find every demo you sent here.':'Choose more labels to carry on.'):queue.length>1?queue.length+' labels to go. One at a time.':'Last one.',
  ];

  return <div className="guide">
    <header className="guide-top"><strong>Artuper</strong><a href="#studio">All tools</a></header>
    <main className="guide-main">
      <div className="guide-track">
        <Waveform peaks={peaks} progress={progress}/>
        <nav aria-label="Progress"><ol>{steps.map((name,i)=><li key={name}><button type="button" disabled={i>reach||!!busy} aria-current={i===step?'step':undefined} onClick={()=>go(i)}>{name}</button></li>)}</ol></nav>
      </div>
      <section className="guide-sheet">
        <h1 ref={heading} tabIndex={-1}>{titles[step]}</h1>
        <p className="guide-lead">{leads[step]}</p>

        {step===0&&<>
          {tracks.length>0&&<ul className="guide-files">{tracks.map((t,i)=><li key={i}>
            <input aria-label={'Title of track '+(i+1)} value={t.title} onChange={e=>set({tracks:tracks.map((x,k)=>k===i?{...x,title:e.target.value}:x),drafts:{}})}/>
            <span>{t.bpm?Math.round(t.bpm)+' BPM, ':''}{clock(t.duration)}</span>
            <button type="button" className="guide-text" disabled={!!busy} onClick={()=>remove(i)}>Remove</button>
          </li>)}</ul>}
          {tracks.length<3&&<label className="guide-drop" data-over={drag} data-small={tracks.length>0} onDragOver={e=>{e.preventDefault();setDrag(true)}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);void add(e.dataTransfer.files)}}>
            <input type="file" multiple accept="audio/*,.wav,.mp3,.flac" disabled={!!busy} onChange={e=>{void add(e.target.files);e.target.value='';}}/>
            <strong>{busy||(tracks.length?'Add another track':'Drop your tracks here')}</strong>
            {!busy&&!tracks.length&&<span>or click to choose WAV, MP3 or FLAC</span>}
          </label>}
          {tracks.length>0&&<label className="guide-field">Your artist name<input value={artist} autoComplete="nickname" onChange={e=>set({artist:e.target.value,drafts:{}})}/></label>}
        </>}

        {step===1&&<>
          {styleGroups.map(([group,names])=><fieldset key={group} className="guide-styles"><legend>{group}</legend>{names.map(name=><button type="button" key={name} aria-pressed={styles.includes(name)} disabled={styles.length===3&&!styles.includes(name)} onClick={()=>toggleStyle(name)}>{name}</button>)}</fieldset>)}
          {files[0]&&(guess?<p className="guide-note" role="status">{guess}</p>:<button type="button" className="guide-text" onClick={()=>void suggest()}>Not sure? Let Artuper guess</button>)}
        </>}

        {step===2&&(open.length?<>
          <ul className="guide-labels">{(more?open:open.slice(0,6)).map(row=>{const on=chosen.includes(row.entry.name);return <li key={row.entry.name}><label data-on={on}>
            <input type="checkbox" checked={on} onChange={()=>toggleLabel(row.entry.name)}/>
            <span><strong>{row.entry.name}</strong><span>{reason(row)}{tierLabel(row.entry)&&' '+tierLabel(row.entry)+'.'}</span></span>
          </label></li>;})}</ul>
          {open.length>6&&<button type="button" className="guide-text" onClick={()=>setMore(!more)}>{more?'Show fewer':'Show '+(open.length-6)+' more'}</button>}
        </>:<p className="guide-note">No label with a listed demo route matches these styles. Go back and try a broader one, such as hard techno or tech trance.</p>)}

        {step===3&&<ul className="guide-links">{tracks.map((t,i)=><li key={i}>
          <label className="guide-field">{t.title}<input type="url" inputMode="url" placeholder="https://soundcloud.com/…" value={t.link} onChange={e=>set({tracks:tracks.map((x,k)=>k===i?{...x,link:e.target.value}:x),drafts:{}})}/></label>
          {tracks.length>1&&<label className="guide-radio"><input type="radio" name="lead" checked={state.lead===i} onChange={()=>set({lead:i,drafts:{}})}/>Labels hear this one first</label>}
        </li>)}</ul>}
        {step===3&&tracks.length>1&&<label className="guide-field guide-playlist">All {tracks.length===2?'two':'three'} in one playlist (optional)<input type="url" inputMode="url" placeholder="https://soundcloud.com/…/sets/…" value={state.playlist} onChange={e=>set({playlist:e.target.value,drafts:{}})}/><small>Labels that accept several tracks get this link too. Labels that want one at a time get your first track, and a line saying you have more.</small></label>}

        {step===4&&active&&target&&<ol className="guide-send">
          <li><h2>Check how they take demos</h2><p>{active.entry.guidance}</p>{labelProfile(active.entry)?.caution&&<p>{labelProfile(active.entry)!.caution}</p>}{labelRules(active.entry).exclusive&&<p>This label wants exclusive demos. Don’t send the same track anywhere else while you wait.</p>}<a href={active.entry.url} target="_blank" rel="noopener noreferrer">Read it on their site</a></li>
          <li><h2>Copy your message</h2><label className="sr-only" htmlFor="guide-message">Message to {active.entry.name}</label><textarea id="guide-message" rows={13} value={body} onChange={e=>set({drafts:{...state.drafts,[active.entry.name]:e.target.value}})}/>
            <button type="button" className="guide-second" onClick={()=>void navigator.clipboard.writeText(body).then(()=>setCopied(true),()=>setError('Copying is blocked. Select the text and copy it yourself.'))}>{copied?'Message copied':'Copy message'}</button></li>
          <li><h2>Send it yourself</h2><p>Artuper never sends anything for you.</p>{target.url&&<a className="guide-second" href={target.url} target="_blank" rel="noopener noreferrer" onClick={()=>setOpened(true)}>{target.label}</a>}</li>
        </ol>}
        {finished&&sentRows.length>0&&<ul className="guide-done">{sentRows.map(([name,at])=><li key={name}><strong>{name}</strong><span>Sent {day(at)}</span></li>)}</ul>}

        {error&&<p className="guide-error" role="alert">{error}</p>}
        <footer className="guide-actions">
          {step===0&&<button type="button" className="guide-primary" disabled={!tracks.length||!!busy} onClick={()=>artist.trim()&&tracks.every(t=>t.title.trim())?go(1):setError(artist.trim()?'Give every track a title.':'Add your artist name so labels know who is writing.')}>Continue</button>}
          {step===1&&<button type="button" className="guide-primary" disabled={!styles.length} onClick={()=>go(2)}>Find labels</button>}
          {step===2&&<button type="button" className="guide-primary" disabled={!queue.length} onClick={()=>go(3)}>{queue.length?'Continue with '+queue.length+(queue.length===1?' label':' labels'):'Choose a label'}</button>}
          {step===3&&<button type="button" className="guide-primary" onClick={()=>{const p=linkProblem(state,queue.map(r=>r.entry));p?setError(p):go(4);}}>Write my messages</button>}
          {step===4&&active&&<><button type="button" className={opened?'guide-primary':'guide-second'} onClick={markSent}>I sent it</button><button type="button" className="guide-text" onClick={()=>{set({chosen:chosen.filter(n=>n!==active.entry.name)});next();}}>Skip this label</button></>}
          {finished&&<><button type="button" className="guide-primary" onClick={()=>go(2)}>Choose more labels</button><a className="guide-second" href="#reply-center">Record a reply</a><button type="button" className="guide-text" onClick={()=>{if(window.confirm('Start with new tracks? Your sent demos stay in Reply Center.')){setFiles([]);setGuess('');setState({...blankGuide(),artist});}}}>Start with new tracks</button></>}
          {step>0&&!finished&&<button type="button" className="guide-text guide-back" onClick={()=>go(step-1)}>Back</button>}
        </footer>
      </section>
    </main>
  </div>;
}
