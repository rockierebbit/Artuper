import {useEffect,useMemo,useRef,useState} from 'react';
import {analyzeAudio,type AudioReport} from './audio';
import {labelResearchStyle} from './analysisEvidence';
import {extractGenreExcerpts} from './genreClient';
import {loadResearch,safeWebUrl} from './labelResearch';
import {keyNames} from './trackKey';
import {rankDemoPack,makeDemoPackCsv,packMatchText,isSoundCloudPlaylistUrl} from './demoPackRanking';
import type {OutreachKind} from './outreachDirectory';
import LabelIntelligence,{LabelSort} from './LabelProfileCard';
import {labelProfile,sortContactRows} from './labelIntelligence';
import './demo-pack.css';
import {campaignKey,type PitchCampaign} from './labelPitch';
import {makeAcousticProfile} from './acousticMatch';
import {measureRadarClips,type RadarClip} from './radarClip';

type Tags=NonNullable<AudioReport['musicTags']>;
type Track={file:File;title:string;style:string;confirmed:boolean;musicKey?:string;report?:AudioReport;radarClips?:RadarClip[];tags?:Tags;status:string;error?:string};
type Props={classify:(file:File,progress:(message:string)=>void,isActive:()=>boolean,partial:(tags:Tags)=>void,prepared?:Float32Array[])=>Promise<Tags>;onBack:()=>void;active:boolean};
const displayDuration=(seconds:number)=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0');
export default function DemoPack({classify,onBack,active}:Props){
  const [tracks,setTracks]=useState<Track[]>([]);
  const [artist,setArtist]=useState('');
  const [playlist,setPlaylist]=useState('');
  const [release,setRelease]=useState('unreleased');
  const [running,setRunning]=useState(false);
  const [notice,setNotice]=useState('');
  const [kind,setKind]=useState<OutreachKind>('Label');
  const [showLoose,setShowLoose]=useState(false);
  const [packStyle,setPackStyle]=useState('');
  const [routeOnly,setRouteOnly]=useState(false);
  const [allOnly,setAllOnly]=useState(false);
  const [showAll,setShowAll]=useState(false);
  const [sort,setSort]=useState<'prestige'|'fit'>('fit');
  const [imported,setImported]=useState(loadResearch);
  const alive=useRef(true);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false};},[]);
  useEffect(()=>{if(active)setImported(loadResearch());},[active]);
  const profile=tracks.map(({title,style,confirmed})=>({title,style,confirmed}));
  const known=tracks.filter(t=>t.style.trim()).length;
  const confirmedAll=tracks.length===3&&tracks.every(t=>t.confirmed&&t.style.trim());
  const results=useMemo(()=>confirmedAll?rankDemoPack(profile,kind,imported,true):[],[tracks,kind,imported]);
  const filtered=sortContactRows(results.filter(row=>(showLoose||row.fit!=='loose')&&(!routeOnly||(row.entry.route==='submission'||row.entry.route==='instagram'))&&(!allOnly||row.coverage===3&&tracks.length===3&&known===3)),kind==='Label'?sort:'fit');
  const shown=showAll?filtered:filtered.slice(0,12);
  const patch=(index:number,change:Partial<Track>)=>setTracks(previous=>previous.map((t,i)=>i===index?{...t,...change}:t));
  function choose(files:FileList|null){
    if(!files)return;
    const list=Array.from(files);
    if(list.length!==3){setNotice('Choose exactly three WAV, MP3 or FLAC files at once. Your existing pack is unchanged.');return;}
    if(list.some(f=>!f.size||f.size>100*1024*1024)){setNotice('Each audio file must be nonempty and under 100 MB.');return;}
    setTracks(list.map(file=>({file,title:file.name.replace(/\.[^.]+$/,''),style:'',confirmed:false,status:'Ready to analyse'})));
    setNotice('Three files ready. Start audio analysis or enter known genres below.');setAllOnly(false);
  }
  async function analyse(indexes:number[]){
    if(running)return;
    setRunning(true);setNotice('');
    let incomplete=0;
    try{
      for(const index of indexes){
        if(!alive.current)break;
        const t=tracks[index];
        patch(index,{status:'Measuring audio…',error:undefined});
        let report=t.report;
        let prepared:Float32Array[]|undefined;
        try{
          if(!report)report=await analyzeAudio(t.file,audio=>{prepared=extractGenreExcerpts(audio);patch(index,{radarClips:measureRadarClips(audio)})});
          if(!alive.current)return;
          patch(index,{report,status:'Measuring style…'});
          const updateTags=(tags:Tags)=>{
            if(!alive.current)return;
            const style=labelResearchStyle(t.confirmed?t.style:undefined,tags.style,tags.candidates);
            patch(index,{tags,style:t.confirmed?t.style:style||t.style});
          };
          const tags=await classify(t.file,message=>{if(alive.current)patch(index,{status:message});},()=>alive.current,updateTags,prepared);
          if(!alive.current)return;
          const style=labelResearchStyle(t.confirmed?t.style:undefined,tags.style,tags.candidates);
          patch(index,{report,tags,style:t.confirmed?t.style:style||t.style,status:tags.note?'Partial genre analysis — review or retry':style?'Genre estimates ready — confirm styles':'No reliable genre suggestion — enter or retry',error:tags.note});
          if(!style||tags.note)incomplete++;
        }catch(error){
          if(!alive.current)return;
          incomplete++;
          patch(index,{status:report?'Technical measurements ready; genre model unavailable':'Audio analysis failed',error:error instanceof Error?error.message:'Try another audio file or enter the genre manually.'});
        }
      }
      if(alive.current)setNotice(incomplete?'Some analysis is incomplete. You can enter or confirm a style and retry individual tracks.':'Analysis finished. Confirm the genre estimates before researching submissions.');
    }finally{if(alive.current)setRunning(false);}
  }
  function transfer(name?:string,radar=false){
    const c:PitchCampaign={artist,bio:'',playlist,unreleased:release==='unreleased',tracks:tracks.map(t=>({title:t.title,style:t.style,confirmed:t.confirmed,bpm:t.report?.bpm??undefined,acoustic:t.report?makeAcousticProfile(t.report):undefined,radarClips:t.radarClips}))};
    if(!c.tracks.length){location.hash=radar?'#labelradar':('#label-desk'+(name?'?label='+encodeURIComponent(name):''));return;}
    try{if(localStorage.getItem(campaignKey)&&!window.confirm('Replace current Label Desk demo details with this pack? Existing label statuses and notes stay; review saved drafts before sending.'))return;localStorage.setItem(campaignKey,JSON.stringify(c));location.hash=radar?'#labelradar':('#label-desk'+(name?'?label='+encodeURIComponent(name):''));}catch{setNotice('Unable to transfer this pack: browser storage unavailable.');}
  }
  function exportRows(){
    const allKinds=(['Label','DJ','Playlist'] as const).flatMap(k=>sortContactRows(rankDemoPack(profile,k,imported,true).filter(r=>showLoose||r.fit!=='loose'),k==='Label'?sort:'fit'));
    const blob=new Blob([makeDemoPackCsv(allKinds,profile)],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='artuper-demo-pack-contacts.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  const pitch=playlist.trim()&&isSoundCloudPlaylistUrl(playlist)&&artist.trim()&&tracks.length===3?[
    'Hi,', '', `I'm ${artist.trim()}, and I'd like to share a private three-track ${release==='unreleased'?'unreleased demo':'promo'} playlist for your consideration.`,
    '',...tracks.map((t,i)=>`${i+1}. ${t.title}`),'',playlist.trim(),'',
    release==='unreleased'?'If any of these tracks fits your catalogue or sets, I would love to hear your feedback.':'If any track fits your sets or programming, I would love to hear your feedback.',
    '', 'Thanks for listening!',artist.trim()
  ].join('\n'):'';
  return <main className="workspace demo-pack">
    <header className="workspace-header"><button className="workspace-brand" onClick={onBack} aria-label="Artuper release studio">artuper<span>.</span></button><span className="workspace-title">Demo Pack</span><button className="workspace-button-secondary" onClick={onBack}>Release studio</button><button className="workspace-button-primary" disabled={running} onClick={()=>transfer()}>Open Label Desk</button><button className="workspace-button-secondary" disabled={running} onClick={()=>transfer(undefined,true)}>LabelRadar Desk</button></header>
    <article className="workflow-card">
      <div className="workflow-heading"><h1>Three tracks. One demo pack.</h1><p className="workflow-question">Find labels and DJs for the whole playlist — or individual tracks.</p><p>Analyse each track, confirm its style and compare matches across the local catalogue. Audio stays on this device.</p></div>
      <div className="workflow-content">
        <section className="demo-pack-section"><h2>1. Your playlist</h2><div className="demo-pack-fields">
          <label>Artist<input value={artist} onChange={e=>setArtist(e.target.value)} placeholder="Artist name"/></label>
          <label>Private SoundCloud playlist<input type="url" value={playlist} onChange={e=>setPlaylist(e.target.value)} placeholder="https://soundcloud.com/…/sets/…"/></label>
          <label>Release status<select value={release} onChange={e=>setRelease(e.target.value)}><option value="unreleased">All unreleased</option><option value="mixed">Mixed / already released</option></select></label>
        </div>{playlist&&!isSoundCloudPlaylistUrl(playlist)&&<p role="status">Use a SoundCloud playlist or share link. Short links are not checked automatically.</p>}
        <label>Choose three audio files (up to 100 MB each)<input type="file" accept="audio/*,.wav,.mp3,.flac,.aif,.aiff" multiple disabled={running} onChange={e=>{choose(e.target.files);e.currentTarget.value='';}}/></label>
        <div className="workspace-inline-actions"><button className="workspace-button-primary" disabled={running||tracks.length!==3} onClick={()=>void analyse([0,1,2])}>{running?'Analysing pack…':'Analyse all three tracks'}</button></div>
        <p><small>The first local model download may be slow. Genre suggestions are tentative and may include multiple styles. Unmastered demos are accepted. This screen does not upload files or send messages; results are held in this tab until it is reloaded.</small></p>
        {notice&&<p role="status">{notice}</p>}</section>
        {!!tracks.length&&<section className="demo-pack-section"><h2>2. Confirm your styles</h2><p>You know your sound better than the model. Its suggestions are only a hint; the shortlist appears after you confirm all three tracks.</p>
          <div className="demo-pack-same"><label>Same styles for all three tracks<input value={packStyle} disabled={running} placeholder="e.g. Acid Techno / Hard Trance / Cinematic Techno" onChange={e=>setPackStyle(e.target.value)}/></label><button className="workspace-button-primary" disabled={running||!packStyle.trim()} onClick={()=>setTracks(previous=>previous.map(t=>({...t,style:packStyle.trim(),confirmed:true})))}>Confirm for all three</button></div><div className="demo-pack-tracks">
          {tracks.map((t,i)=><div className="studio-item-card" key={t.file.name+'-'+i}>
            <label>Track {i+1} title<input value={t.title} disabled={running} onChange={e=>patch(i,{title:e.target.value})}/></label>
            <p className="demo-pack-status" role="status">{t.status}</p>
            {t.report&&<dl className="demo-pack-metrics"><div><dt>Duration</dt><dd>{displayDuration(t.report.duration)}</dd></div><div><dt>Estimated BPM</dt><dd>{t.report.bpm??'—'}</dd></div><div><dt>Key — check major/minor</dt><dd><select aria-label={'Key of '+t.title} value={t.musicKey??''} onChange={e=>patch(i,{musicKey:e.target.value||undefined})}><option value="">{t.report.profile.key?t.report.profile.key+' (estimate)':'Unknown'}</option>{keyNames.map(k=><option key={k}>{k}</option>)}</select></dd></div><div><dt>LUFS-I (estimate)</dt><dd>{t.report.lufs==null?'—':t.report.lufs.toFixed(1)}</dd></div><div><dt>Peak dBFS</dt><dd>{t.report.peakDb.toFixed(1)}</dd></div><div><dt>Character</dt><dd>{t.report.profile.brightness}</dd></div></dl>}
            {t.report?.tempoAmbiguous&&<p><small>Check tempo ambiguity: {t.report.tempoCandidates?.map(c=>c.bpm).join(', ')} BPM.</small></p>}
            {t.report&&<div aria-label={'Genre analysis for '+t.title}><p><strong>Main genre:</strong> {t.tags?.genre??(running?'Analysing…':'Not classified yet')}</p><p><strong>Suggested styles:</strong> {labelResearchStyle(undefined,t.tags?.style,t.tags?.candidates)||(running?'Analysing…':'No reliable suggestion yet')}</p>{t.tags&&<p><strong>Mood:</strong> {t.tags.mood}{t.tags.candidates.length>0&&<small> · Alternatives: {t.tags.candidates.map(c=>c.label+' ('+c.votes+'/'+c.excerpts+' excerpts)').join(', ')}</small>}</p>}</div>}
            {t.error&&<p><small>{t.error}</small></p>}
            <label>Style(s) for matching<input value={t.style} disabled={running} placeholder="e.g. Acid Techno / Hard Trance / Cinematic Techno" onChange={e=>patch(i,{style:e.target.value,confirmed:false})}/></label>
            <label className="demo-pack-check"><input type="checkbox" checked={t.confirmed} disabled={running||!t.style.trim()} onChange={e=>patch(i,{confirmed:e.target.checked})}/> Artist-confirmed style</label>
            <button disabled={running} onClick={()=>void analyse([i])}>Analyse / retry track</button>
          </div>)}
        </div></section>}
        <section className="demo-pack-section"><h2>3. Combined shortlist</h2>
          <p>Labels that document several of your styles come first. Neighbouring genres are kept apart as loosely related. These are research leads, not verified listening matches or confirmed open inboxes. Check recent releases and the current submission route before sending.</p>
          <div className="workspace-inline-actions">{(['Label','DJ','Playlist'] as const).map(k=><button key={k} aria-pressed={kind===k} onClick={()=>{setKind(k);setShowAll(false)}}>{k==='DJ'?'DJs':k+'s'}</button>)}</div>
          <div className="demo-pack-filters">
            <label className="demo-pack-check"><input type="checkbox" checked={showLoose} onChange={e=>setShowLoose(e.target.checked)}/> Show loosely related ({results.filter(r=>r.fit==='loose').length})</label>
            <label className="demo-pack-check"><input type="checkbox" checked={routeOnly} onChange={e=>setRouteOnly(e.target.checked)}/> Listed demo or profile route only</label>
            <label className="demo-pack-check"><input type="checkbox" checked={allOnly} disabled={known!==3} onChange={e=>setAllOnly(e.target.checked)}/> All three tracks match</label>
          </div>
          {kind==='Label'&&<LabelSort sort={sort} onSort={setSort} total={filtered.length} assessed={filtered.filter(r=>{const p=labelProfile(r.entry);return p&&p.tier!=='Not assessed'}).length}/>}
          <p><strong>{filtered.length} {kind==='DJ'?'DJs':kind.toLowerCase()+'s'}</strong> · {tracks.filter(t=>t.confirmed).length}/3 styles confirmed{confirmedAll?' · '+results.filter(r=>r.fit==='strong').length+' strong, '+results.filter(r=>r.fit==='good').length+' good':''}.</p>
          <button disabled={!confirmedAll} onClick={exportRows}>Export all labels, DJs and playlists (CSV)</button>
          {kind==='Label'&&release!=='unreleased'&&<p>Some labels require unreleased material; identify released tracks before pitching.</p>}
          {!confirmedAll&&<p>Add three tracks and confirm the style of each one to see contacts.</p>}
          {shown.map(row=><article className="studio-item-card demo-pack-result" key={row.entry.name}>
            <div className="demo-pack-result-head"><h3>{row.entry.name}</h3><span>{row.fit==='strong'?'Strong fit':row.fit==='good'?'Good fit':'Loosely related'}</span></div>
            <p>{row.styles.length?<><strong>Your styles in its catalogue:</strong> {row.styles.join(', ')}</>:'None of your styles is listed directly.'}{row.relatedStyles.length>0&&<> · also close to {row.relatedStyles.join(', ')}</>}</p>
            {new Set(tracks.map(t=>t.style)).size>1&&<ul>{row.tracks.map((match,i)=><li key={i}><strong>{tracks[i].title}:</strong> {packMatchText(match,tracks[i])}</li>)}</ul>}
            <p>{row.entry.evidence}</p>
            <LabelIntelligence entry={row.entry}/>
            <p><small>{row.entry.checkedAt?'Recorded source review: '+row.entry.checkedAt:'No recorded live route verification.'} {row.entry.guidance}</small></p>
            <div className="demo-pack-links">{row.entry.kind==='Label'&&<button disabled={running} onClick={()=>transfer(row.entry.name)}>Prepare personal pitch</button>}{safeWebUrl(row.entry.url)&&<a href={row.entry.url} target="_blank" rel="noopener noreferrer">{row.entry.route==='submission'?'Listed submission link':row.entry.route==='instagram'?'DJ profile':'Research link'}</a>}{safeWebUrl(row.entry.evidenceUrl)&&<a href={row.entry.evidenceUrl} target="_blank" rel="noopener noreferrer">Catalogue/source</a>}</div>
          </article>)}
          {filtered.length>12&&<button onClick={()=>setShowAll(v=>!v)}>{showAll?'Show first 12':'Show all '+filtered.length+' matches'}</button>}
        </section>
        <section className="demo-pack-section"><h2>4. Prepare the pitch</h2><p>Make sure the recipient accepts multiple tracks. Test the private playlist link in a logged-out window. Adapt the opening to the recipient and their catalogue or sets.</p>
          {pitch?<><textarea aria-label="Draft pitch" readOnly rows={12} value={pitch}/><button onClick={async()=>{try{await navigator.clipboard.writeText(pitch);setNotice('Pitch copied.');}catch{setNotice('Copy the text manually.');}}}>Copy pitch</button></>:<p>Enter the artist, playlist link and three tracks to draft a message.</p>}
        </section>
      </div>
    </article>
  </main>;
}
