import {weightedMatch,describeMatch,rankTrial} from './weightedMatch';
import ListeningPanel from './ListeningPanel';
import {validProfile as validDemoAudio} from './libraryImport';
function attachDemoProfiles(c:PitchCampaign,raw:string){
 const data=JSON.parse(raw);
 const key=(value:unknown)=>typeof value==='string'?value.trim().toLowerCase():'';
 if(data?.format!=='artuper-demo-profiles-v1'||!key(c.artist)||key(data.artist)!==key(c.artist)||!Array.isArray(data.tracks)||!data.tracks.length||data.tracks.length>100)throw Error();
 const used=new Set<string>();
 const tracks=c.tracks.slice();
 for(const row of data.tracks){
  const title=key(row?.title);
  const hits=tracks.filter(t=>key(t.title)===title);
  if(!title||used.has(title)||hits.length!==1||!validDemoAudio(row.acoustic))throw Error();
  used.add(title);
  const i=tracks.indexOf(hits[0]);
  if(!tracks[i].acoustic)tracks[i]={...tracks[i],acoustic:row.acoustic};
 }
 return tracks;
}
import {getResearch,peopleReviewed} from './peopleResearch';
import {csvCell} from './labelExport';
import {compareModels,files,modelFiles} from './labelModels';
import {labelKey,creditedArtists} from './acousticMatch';
import {sourceCorroboration} from './labelSoundResearch';
import {useEffect,useMemo,useState} from 'react';
import {findOutreach,type DirectoryEntry} from './outreachDirectory';
import {rankDemoPack,makeDemoPackCsv} from './demoPackRanking';
import {labelProfile,sortContactRows} from './labelIntelligence';
import LabelIntelligence from './LabelProfileCard';
import PrivateLabelResearch from './PrivateLabelResearch';
import {loadResearch,researchSearch,safeWebUrl} from './labelResearch';
import {buildResearchQueries,researchBrief} from './labelRadarResearch';
import {catalogueSuggestion,singleMail,gmailDraft,blankCampaign,blankNotes,campaignKey,notesKey,createPitch,pitchWarnings,labelRules,validContact,selectedTracks,type PitchCampaign,type PitchNotes,type PitchTrack} from './labelPitch';
import './label-desk.css';
import LiveResearchPanel,{EvidenceDetails} from './LiveResearchPanel';
import {readEvidence,evidenceSummary,rankMetadataLabels,type EvidenceMap,type ResearchEvidence} from './liveLabelResearch';
import AcousticMatchPanel from './AcousticMatchPanel';
import {readTracker,logSubmission} from './contactTracker';
import CatalogueVibePanel from './CatalogueVibePanel';
import {catalogueSeed,readCatalogueReferences,mergeCatalogueReferences,evaluateVibe} from './catalogueVibe';
import {recommendRadarGenres} from './radarAssistant';
import {readAcousticReferences,rankAcousticLabels,type AcousticReference} from './acousticMatch';

type SearchMode='Precision'|'Balanced'|'Discovery';
export function searchPack(tracks:PitchCampaign['tracks'],imported:DirectoryEntry[],mode:SearchMode){
 const base=rankDemoPack(tracks,'Label',imported,mode!=='Precision');
 const allowed=(name:string,i:number)=>!['mutantdiscorecords','ibogarecords'].includes(labelKey(name))||(tracks[i].psyFocus?tracks[i].psyFocus==='main':/psy[ -]?trance/i.test(tracks[i].style));
 const links:Record<string,string[]>={acidtechno:['Hypnotic Techno','Hard Techno','Peak Time Techno','Tech Trance'],hardtrance:['Tech Trance','Neo Rave','Hard Techno'],cinematictechno:['Progressive Trance','Cosmic Techno','Melodic Techno','Peak Time Techno'],hardtechno:['Industrial Techno','Schranz','Neo Rave'],techtrance:['Hard Trance','Peak Time Techno'],melodictechno:['Progressive House','Cosmic Techno'],techno:['Hypnotic Techno','Peak Time Techno']};
 const expanded=tracks.map(t=>({...t,style:[...new Set(t.style.split(/[;,/]/).flatMap(x=>links[labelKey(x.trim())]??[]))].join(', ')}));
 if(mode==='Discovery')for(const row of rankDemoPack(expanded,'Label',imported,false)){
 if(base.some(x=>x.entry.name===row.entry.name))continue;
 for(const m of row.tracks)if(m.match){m.match=1;m.basis='Exploratory crossover'}
 base.push(row);
 }
 return base.map(row=>{
 const hits=row.tracks.map((m,i)=>allowed(row.entry.name,i)?m:{match:0 as const,basis:'',tag:''});
 return {...row,tracks:hits,coverage:hits.filter(x=>x.match).length,direct:hits.filter(x=>x.match===3).length,score:hits.reduce((sum,m)=>sum+m.match,0)};
 }).filter(row=>row.coverage>0);
}
type Stage='research'|'ready'|'sent'|'reply'|'passed'|'signed';
type RecordRow={notes:PitchNotes;stage:Stage;sentAt?:string;followedAt?:string;subject?:string;body?:string;draftBasis?:string};
const emptyRow=():RecordRow=>({notes:blankNotes(),stage:'research'});
const load=<T,>(key:string,fallback:T):T=>{try{const value=JSON.parse(localStorage.getItem(key)??'null');return value&&typeof value==='object'?value:fallback;}catch{return fallback;}};
const save=(key:string,value:unknown)=>{try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}};
const safeCampaign=()=>{const c=load(campaignKey,blankCampaign());return Array.isArray(c.tracks)&&c.tracks.length&&typeof c.artist==='string'&&c.tracks.every(t=>typeof t.title==='string'&&typeof t.style==='string')?{...blankCampaign(),...c}:blankCampaign();};
const safeRecords=()=>{const raw=load<Record<string,RecordRow>>(notesKey,{});return Object.fromEntries(Object.entries(raw).filter(([,v])=>v&&v.notes&&Array.isArray(v.notes.selection)).map(([k,v])=>[k,{...v,notes:{...blankNotes(),...v.notes}}]));};
const statuses:Record<Stage,string>={research:'Research',ready:'Ready',sent:'Sent',reply:'Reply',passed:'Passed',signed:'Signed'};
const link=(url:string,label:string)=>safeWebUrl(url)?<a href={url} target="_blank" rel="noopener noreferrer">{label}</a>:null;
function download(name:string,data:string,type:string){const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export function openLabelDeskUrl(name?:string){return '#label-desk'+(name?'?label='+encodeURIComponent(name):'');}
export function stashPack(c:PitchCampaign){return save(campaignKey,c);}
export default function LabelDesk({onBack,initialLabel}:{onBack:()=>void;initialLabel:string}){
 const [campaign,setCampaign]=useState(safeCampaign);
 const [records,setRecords]=useState(safeRecords);
 const [imported,setImported]=useState(loadResearch);
 const [selected,setSelected]=useState(initialLabel);
 const [filter,setFilter]=useState('');
 const [catalogue,setCatalogue]=useState(readCatalogueReferences);
 const [sort,setSort]=useState<'fit'|'prestige'|'acoustic'|'catalogue'|'priority'>('priority');
 const [evidence,setEvidence]=useState<EvidenceMap>(readEvidence);
 const [refs,setRefs]=useState<AcousticReference[]>(readAcousticReferences);
 const [stageFilter,setStageFilter]=useState<'all'|Stage>('all');
 const [routeOnly,setRouteOnly]=useState(false);
 const [mode,setMode]=useState<SearchMode>('Discovery');
 const [limit,setLimit]=useState(15);
 const [artists,setArtists]=useState(()=>load('artuper.label-desk.research.v1',{artists:'',styles:''}).artists);
 const [extraStyles,setExtraStyles]=useState(()=>load('artuper.label-desk.research.v1',{artists:'',styles:''}).styles);
 useEffect(()=>{save('artuper.label-desk.research.v1',{artists,styles:extraStyles});},[artists,extraStyles]);
 const [reviewed,setReviewed]=useState<string[]>(()=>load('artuper.label-desk.reviewed.v1',[]));
 useEffect(()=>{save('artuper.label-desk.reviewed.v1',reviewed);},[reviewed]);
 const [notice,setNotice]=useState('');
 const [storageOK,setStorageOK]=useState(true);
 const [draftEdit,setDraftEdit]=useState(false);
 const [showResearch,setShowResearch]=useState(false);
 const [confirmClear,setConfirmClear]=useState(false);
 useEffect(()=>{setStorageOK(save(campaignKey,campaign)&&save(notesKey,records));},[campaign,records]);
 useEffect(()=>{if(initialLabel)setSelected(initialLabel);if(!location.hash.includes("?listen="))window.scrollTo(0,0);},[initialLabel]);
 const styles=[...new Set(campaign.tracks.flatMap(t=>t.style.split(/[;,/]/).map(s=>s.trim()).filter(Boolean)))].join(' / ');
 const researchStyles=extraStyles.trim()||styles;
 const directory=useMemo(()=>findOutreach('Label','',false,true,imported).map(x=>x.entry),[imported]);
 const ranked=useMemo(()=>searchPack(campaign.tracks,imported,mode),[campaign.tracks,imported,mode]);
 const matchByName=new Map(ranked.map(r=>[r.entry.name,r]));
 const all=styles?ranked:directory.map(entry=>({entry,coverage:0,direct:0,score:0,tracks:[]}));
 // Preserve previously selected/sent candidates even if genre filters later change.
 const metadataRanks=rankMetadataLabels(campaign.tracks,evidence);
 const metadataByName=new Map(metadataRanks.map(r=>[r.label,r]));
 const matchingRefs=useMemo(()=>refs.filter(r=>sourceCorroboration(r).status!=='imprint conflict'),[refs]);
 const [engines,setEngines]=useState([...files.keys()]);
 const [weighted,setWeighted]=useState(false);
 const [recentAudio,setRecentAudio]=useState(false);
 const comparisons=useMemo(()=>campaign.tracks.map(track=>{
   if(!track.acoustic||!track.confirmed)return [];
   const artist=new Set(creditedArtists({artist:campaign.artist,title:track.title}));
   const pool=matchingRefs.filter(r=>!creditedArtists(r).some(a=>artist.has(a)));
   return compareModels(track.acoustic,pool,recentAudio);
 }),[campaign.tracks,campaign.artist,matchingRefs,recentAudio]);
 const acousticRanks=rankAcousticLabels(campaign.tracks,matchingRefs);
 const acousticByName=new Map(acousticRanks.map(r=>[r.label,r]));
 const releaseRefs=mergeCatalogueReferences([...catalogueSeed,...catalogue]);
 const vibeByName=new Map(all.map(r=>{const per=campaign.tracks.flatMap((t,i)=>t.style.trim()?[evaluateVibe(r.entry.name,t,r.tracks[i]?.match===3?100:r.tracks[i]?.match===1?65:0,recommendRadarGenres(t.style,t.bpm),null,matchingRefs,releaseRefs)]:[]);return [r.entry.name,per.sort((a,b)=>Number(b.semanticReady)-Number(a.semanticReady)||Number(b.ready)-Number(a.ready)||b.priority-a.priority)[0]] as const;}));
 const closed=(e:DirectoryEntry)=>e.intakeStatus==='closed'||(evidence[e.name]??[]).some(r=>(r.source==='label-owned domain'||r.source==='label platform')&&r.signal==='possible closure');
 const visibleBase=sortContactRows([...all,...directory.filter(e=>!all.some(r=>r.entry.name===e.name)&&(records[e.name]||e.name===selected||!!filter&&e.name.toLowerCase().includes(filter.toLowerCase()))).map(entry=>({entry,coverage:0,direct:0,score:0,tracks:[]}))],sort==='acoustic'||sort==='catalogue'||sort==='priority'?'fit':sort).filter(r=>(!routeOnly||(r.entry.route==='submission'&&!closed(r.entry)))&&(!filter||r.entry.name.toLowerCase().includes(filter.toLowerCase()))&&(stageFilter==='all'||(records[r.entry.name]?.stage??'research')===stageFilter));
 const priority=(e:DirectoryEntry)=>{const r=records[e.name];return closed(e)?-2:r?.sentAt?-1:r?.notes?.routeChecked&&validContact(r.notes)?3:e.route==='submission'?2:1;};
 const visible=sort==='priority'?[...visibleBase].sort((a,b)=>priority(b.entry)<0||priority(a.entry)<0?priority(b.entry)-priority(a.entry):Number(vibeByName.get(b.entry.name)?.semanticReady??false)-Number(vibeByName.get(a.entry.name)?.semanticReady??false)||Number(vibeByName.get(b.entry.name)?.ready??false)-Number(vibeByName.get(a.entry.name)?.ready??false)||(vibeByName.get(b.entry.name)?.priority??0)-(vibeByName.get(a.entry.name)?.priority??0)||priority(b.entry)-priority(a.entry)||b.score-a.score):sort==='catalogue'?[...visibleBase].sort((a,b)=>(metadataByName.get(b.entry.name)?.score??-1)-(metadataByName.get(a.entry.name)?.score??-1)):sort==='acoustic'?[...visibleBase].sort((a,b)=>(acousticByName.get(b.entry.name)?.score??-1)-(acousticByName.get(a.entry.name)?.score??-1)):visibleBase;
 const entry=directory.find(e=>e.name===selected);
 const record=records[selected]??emptyRow();
 const notes=record.notes;
 const suggestion=entry?catalogueSuggestion(entry.name,selectedTracks(campaign,notes,entry),releaseRefs):undefined;
 const arContacts=entry && !entry.privateResearch
   ? (getResearch(entry.name)?.people??[]).filter(p=>p.kind==='ar' && p.name.trim() && safeWebUrl(p.url)) : [];
 const pitch=entry?createPitch(campaign,notes,entry):{subject:'',body:''};
 const subject=record.subject??pitch.subject,body=record.body??pitch.body;
 const basis=JSON.stringify([campaign,notes.recipient,notes.reference,notes.referenceUrl,notes.observation,notes.confirmed,notes.personalLine,notes.tone,notes.includePack,notes.selection]);
 const warnings=entry?pitchWarnings(campaign,notes,entry):[];
 if(entry&&['mutantdiscorecords','ibogarecords'].includes(labelKey(entry.name))&&selectedTracks(campaign,notes,entry).some(t=>t.psyFocus?t.psyFocus!=='main':!/psy[ -]?trance/i.test(t.style)))warnings.push('Psytrance specialists are disabled for this selection.');
 if(entry&&entry.url.startsWith('https://traxroom.com/d/')&&notes.routeChecked&&(notes.contactType!=='form'||notes.contactValue?.replace(/\/$/,'')!==entry.url))warnings.push('Check the official Traxroom form and select it as the destination.');
 if(entry&&entry.intakeStatus!=='closed'&&closed(entry))warnings.push('Official source indicates a possible closed intake. Recheck the source before preparing a send.');
 if(record.body!==undefined&&record.draftBasis&&record.draftBasis!==basis)warnings.push('Demo details or pitch notes changed. Regenerate and review your custom draft before sending.');
 const draftUrl=entry&&!entry.guidance.startsWith('Manual email only')&&!warnings.length&&!record.sentAt&&['ready','research'].includes(record.stage)?gmailDraft(notes,subject,body):'';
 const rules=entry?labelRules(entry):null;
 const queries=buildResearchQueries(researchStyles,artists,new Date().getFullYear());
 const [picks,pick]=useState<string[]>([]);
 const radar=load('artuper.labelradar.v1',{ledger:[] as {label:string}[]}).ledger;
 const history=readTracker();
 const candidates=directory.flatMap(entry=>{
 const record=records[entry.name];if(!record||record.stage!=='ready'||record.sentAt||record.notes.contactType!=='email')return [];
 const notes=record.notes;
  const pitch=entry?createPitch(campaign,notes,entry):{subject:'',body:''};
 const subject=record.subject??pitch.subject,body=record.body??pitch.body;
 const basis=JSON.stringify([campaign,notes.recipient,notes.reference,notes.referenceUrl,notes.observation,notes.confirmed,notes.personalLine,notes.tone,notes.includePack,notes.selection]);
 const warnings=entry?pitchWarnings(campaign,notes,entry):[];
 if(entry&&['mutantdiscorecords','ibogarecords'].includes(labelKey(entry.name))&&selectedTracks(campaign,notes,entry).some(t=>t.psyFocus?t.psyFocus!=='main':!/psy[ -]?trance/i.test(t.style)))warnings.push('Psytrance specialists are disabled for this selection.');
 if(entry&&entry.url.startsWith('https://traxroom.com/d/')&&notes.routeChecked&&(notes.contactType!=='form'||notes.contactValue?.replace(/\/$/,'')!==entry.url))warnings.push('Check the official Traxroom form and select it as the destination.');
 if(entry&&entry.intakeStatus!=='closed'&&closed(entry))warnings.push('Official source indicates a possible closed intake. Recheck the source before preparing a send.');
 if(record.body!==undefined&&record.draftBasis&&record.draftBasis!==basis)warnings.push('Demo details or pitch notes changed. Regenerate and review your custom draft before sending.');
 const draftUrl=entry&&!entry.guidance.startsWith('Manual email only')&&!warnings.length&&!record.sentAt&&['ready','research'].includes(record.stage)?gmailDraft(notes,subject,body):'';
 const to=notes.contactValue||'';
 const key=labelKey(entry.name);
 const blocked=!draftUrl||!to||rulesBlocked()||history.some(h=>labelKey(h.name)===key||h.destination.toLowerCase()===to.toLowerCase())||!Array.isArray(radar)||radar.some(r=>labelKey(r.label)===key);
 function rulesBlocked(){const r=labelRules(entry);return r.exclusive||r.upload||r.research||!!record.body&&record.draftBasis!==basis}
 const id=JSON.stringify([entry.name,to,subject,body,basis]);
 return [{id,name:entry.name,blocked,to,subject,body,done:()=>{
 const sentAt=new Date().toISOString();
 setRecords(prev=>({...prev,[entry.name]:{...record,stage:'sent',sentAt,subject,body,draftBasis:basis}}));
 if(!logSubmission({kind:'Label',name:entry.name,artist:campaign.artist,tracks:(notes.includePack?campaign.tracks:selectedTracks(campaign,notes,entry)).map(t=>t.title),channel:'email',destination:to,source:notes.contactSource||'',subject,sentAt,followupAllowed:false}))throw Error();
 }}];
 });
 const chosen=candidates.filter(m=>!m.blocked&&picks.includes(m.id));
 const stats=Object.values(records);
 const patch=(changes:Partial<PitchCampaign>)=>setCampaign(c=>({...c,...changes}));
 const patchTrack=(index:number,change:Partial<PitchTrack>)=>setCampaign(c=>({...c,tracks:c.tracks.map((t,i)=>i===index?{...t,...change}:t)}));
 function update(next:Partial<RecordRow>){if(!entry)return;setRecords(previous=>({...previous,[selected]:{...(previous[selected]??emptyRow()),...next}}));}
 function note(next:Partial<PitchNotes>){
   const reset='contactValue' in next || 'contactType' in next || 'contactSource' in next || next.routeChecked===false;
   update({notes:{...notes,...(reset&&arContacts.some(p=>p.name===notes.recipient)?{recipient:''}:{}),...('selection' in next?{confirmed:false}:{}),...next}});
 }
 function setContact(row:ResearchEvidence,value:string,type:'email'|'form'){note({contactType:type,contactValue:value,contactSource:row.url,routeChecked:false,routeCheckedAt:undefined});setNotice('Contact candidate filled from source. Check policy before confirming.');}
 function setReference(row:ResearchEvidence){note({reference:row.title,referenceUrl:row.url,confirmed:false});setNotice('Reference source added to pitch notes. Verify the release and write your own observation before using it.');}
 function select(name:string){setSelected(name);setDraftEdit(false);setNotice('');requestAnimationFrame(()=>document.getElementById('label-pitch-editor')?.scrollIntoView({block:'start',behavior:'smooth'}));}
 async function copy(value:string,message:string){try{await navigator.clipboard.writeText(value);setNotice(message);}catch{setNotice('Clipboard unavailable. Select and copy the text manually.');}}
 const noFollowUp=entry&&/avoid follow-up|no follow-up|do not follow up/i.test(entry.guidance);
 return <main className="workspace label-desk">
  <header className="workspace-header"><button className="workspace-brand" onClick={onBack} aria-label="Artuper release studio">artuper<span>.</span></button><span className="workspace-title">Label Desk</span><a className="workspace-button-secondary" href="#dj-desk">DJ Desk</a><a className="workspace-button-secondary" href="#reply-center">Reply Center</a><a className="workspace-button-secondary" href="#labelradar">LabelRadar Desk</a><button className="workspace-button-secondary" onClick={onBack}>Release studio</button></header>
  <article className="workflow-card">
   <section className="desk-section"><h2>Campaign Manager · {chosen.length} selected</h2><p>Mark verified email pitches Ready below. Check your links and any submissions outside this browser. Local history and LabelRadar entries block repeats. Forms and exclusive demos stay separate.</p>
 {candidates.map(m=><div key={m.name}><label className="desk-check"><input type="checkbox" disabled={m.blocked} checked={chosen.includes(m)} onChange={e=>pick(e.target.checked?[...picks,m.id]:picks.filter(x=>x!==m.id))}/>{m.name} · {m.to} {m.blocked?'· Review required or already contacted':''}</label><details><summary>{m.subject}</summary><p style={{whiteSpace:'pre-wrap'}}>{m.body}</p></details></div>)}
 {chosen.length>0&&<DirectMail {...chosen[0]} batch={chosen}/>}</section>
   <PeopleFinder directory={directory} select={select} closed={closed}/>
   <div className="workflow-heading"><h1>Find the right label.</h1><p className="workflow-question">Research, personalise and track every demo submission.</p><p>Start with your listening links, or bring in your analysed Demo Pack. No audio upload required. Nothing is sent automatically.</p></div>
   <ListeningPanel campaign={campaign} patchTrack={patchTrack} start={next=>setCampaign(c=>c===campaign?next:c)}/>
   <section className="desk-section" aria-label="A&R review">
    <h2>One demo at a time</h2>
    <p>Confirm each track’s styles below. These suggestions use your tags and catalogue evidence when available. Listed routes still need a live check. Nothing is sent here.</p>
    {notice&&<p role="status">{notice}</p>}<details className="studio-item-card"><summary>Local audio models · CLAP {engines.map(k=>' + '+k)}</summary>
     <p>Optional non-commercial research. Download the original models below and select the files for this session. Keep AI enabled in Compare actual audio. Reanalyse demos and reference files to add new models. Audio stays in this browser.</p>
     {Object.entries(modelFiles).map(([name,path])=>{
      const key=name as keyof typeof modelFiles;
      return <div key={name}><a href={'https://essentia.upf.edu/models/feature-extractors/'+path} target="_blank" rel="noreferrer">{name} · {key==='MAEST'?'329':'18'} MB</a>
      <label>Local {name} file<input type="file" accept=".onnx" onChange={async e=>{
       const f=e.target.files?.[0];if(!f)return;
       const input=e.target;input.disabled=true;
       try{const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await f.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
       if(hash!==(key==='MAEST'?'f1a309bf9135771cfa19a44d0a00fa020e506c2763db82776bfd5cd9c304f118':'36bc182767eae0bef8e6afc704aec4325673343fc656f77c81ba2008e8cec833'))throw Error();
       files.set(key,f);setEngines([...files.keys()]);setNotice(name+' enabled for new analyses.');
       }catch{input.value='';setNotice('Model verification failed. Use the linked ONNX file.')}finally{input.disabled=false}
      }}/></label>{engines.includes(key)&&<button onClick={()=>{files.delete(key);setEngines([...files.keys()])}}>Disable {name}</button>}</div>
     })}
     <small>Each model votes separately on compatible catalogues. Scores add 1 / (3 + rank) for each vote. More coverage can raise a label’s position. This combined ranking is experimental.</small>
    </details>
    <label className="desk-check"><input type="checkbox" checked={weighted} onChange={e=>setWeighted(e.target.checked)}/> Test weighted ranking for submission routes</label>
    {weighted&&<small>Audio 50% · first style 30% · other styles 10% · tempo and dynamics 10%. Missing signals are neutral. Original positions are shown alongside each suggestion. This does not change sending or credit allocation.</small>}
    <label className="desk-check"><input type="checkbox" checked={recentAudio} onChange={e=>setRecentAudio(e.target.checked)}/> Limit audio comparisons to dated references with source links from the last two years</label>
    <div className="desk-tracks">{campaign.tracks.map((track,index)=>{
      const psy=track.psyFocus??(/psy[ -]?trance/i.test(track.style)?'main':'influence');
      const specialist=(name:string)=>['mutantdiscorecords','ibogarecords'].includes(labelKey(name));
      const audio=comparisons[index].filter(r=>psy!=='exclude'||!specialist(r.label)).sort((a,b)=>psy==='influence'?Number(specialist(a.label))-Number(specialist(b.label)):0).map((r,i)=>({...r,rank:i+1}));
      const byLabel=new Map(audio.map(r=>[labelKey(r.label),r]));
      const routeByName=new Map(directory.map(e=>[labelKey(e.name),e]));
      const audioRank=(name:string)=>byLabel.get(labelKey(name))?.rank??Infinity;
      const matches=ranked.filter(r=>r.tracks[index]?.match);
      const baseline=matches.filter(r=>(psy==='main'||!specialist(r.entry.name))&&r.entry.route==='submission'&&!closed(r.entry)&&!records[r.entry.name]?.sentAt&&['research','ready'].includes(records[r.entry.name]?.stage??'research')&&labelRules(r.entry).min<=1)
        .map(r=>({entry:r.entry,hit:r.tracks[index],fit:evaluateVibe(r.entry.name,track,r.tracks[index].match===3?100:65,recommendRadarGenres(track.style,track.bpm),null,matchingRefs,releaseRefs)}))
        .sort((a,b)=>b.hit.match-a.hit.match||audioRank(a.entry.name)-audioRank(b.entry.name)||Number(b.fit.semanticReady)-Number(a.fit.semanticReady)||b.fit.priority-a.fit.priority);
      const {rows:routes,applied}=rankTrial(baseline,weighted,row=>
        weightedMatch(track,row.entry,byLabel.get(labelKey(row.entry.name)),row.fit.metadata.medianBpm));
      return <article className="studio-item-card" key={index}>
        <h3>{track.title.trim()||'Track '+(index+1)}</h3>
        <label>Psytrance specialist labels (Iboga and Mutant Disco)<select value={psy} onChange={e=>patchTrack(index,{psyFocus:e.target.value as PitchTrack['psyFocus']})}><option value="main">Include</option><option value="influence">Influence only · lower priority, no outreach</option><option value="exclude">Exclude</option></select></label>
        <p>{track.style||'Add styles below'}</p>
        {!track.confirmed||!track.title.trim()||!track.style.trim()?<small>Check title and confirm styles to start.</small>:<>
          <h4>Closest catalogues · audio</h4>
          {!track.acoustic?.semantic&&!track.acoustic?.localV1?<p>Analyse this demo with CLAP in Compare actual audio below.</p>:!audio.length?<p>Insufficient references. Use at least three eligible recordings overall and two independent artist groups per ranked label. Check the date filter.</p>:<>
           <small>{audio.length} ranked catalogues · Similarity only. A high rank does not predict acceptance. Direct style matches come first in the submission list.</small>
           {audio.slice(0,5).map(row=>{
             const e=routeByName.get(labelKey(row.label));
             const available=routes.some(r=>labelKey(r.entry.name)===labelKey(row.label));
             const status=e&&closed(e)?'On hold':e&&records[e.name]?.sentAt?'Already contacted':available?'Listed below':e?.route==='submission'?'Check style and submission rules':'Research only';
             return <details key={row.label}>
               <summary>#{row.rank} {row.label} · {status}</summary>
               <p>{row.references} recordings · {row.artists} independent artist groups · {row.recentArtists} with recent sources</p>
               <p>{row.votes.map(v=>v.name+' #'+v.row.rank+' ('+v.row.artists+' artist groups)').join(' · ')} · References shown for {row.votes[0].name}</p>
               {row.votes.some(v=>Math.abs((v.row.rawRank??0)-(v.row.rank??0))>=4)&&<small>Rank changes substantially with the comparison method. Listen before shortlisting.</small>}
               <ul>{row.nearest.map(({reference:r})=><li key={r.id}>{link(r.url,[r.artist,r.title].filter(Boolean).join(' — '))??[r.artist,r.title].filter(Boolean).join(' — ')} {r.released}</li>)}</ul>
               {e&&link(e.url,'Review source')}
             </details>
           })}
          </>}
          <h4>Submission routes</h4>
          {track.radarClips?.[0]&&<p>Suggested LabelRadar excerpt · {track.radarClips[0].start}–{track.radarClips[0].end} s · Preview in LabelRadar Desk before spending credits.</p>}
          <small>{routes.length} listed routes · {matches.filter(r=>closed(r.entry)).length} on hold</small>
          {weighted&&!applied&&routes.length>0&&<small>Original ranking retained. No secondary genre or independent audio is available for these routes.</small>}
          {routes.map(({entry:e,hit,fit,original,test},position)=>{
            const explanation=applied&&test&&<small>#{position+1} · previously #{original} · {describeMatch(test)}{fit.metadata.genreConflict?' · Catalogue conflict, review only':''}</small>;
            const saved=records[e.name];
            const existing=!!(saved?.body||saved?.subject||saved?.notes.selection.length);
            if(position>=4)return <details key={e.name}><summary>{e.name} · {hit.tag} {byLabel.has(labelKey(e.name))&&'· Audio #'+audioRank(e.name)}</summary>{explanation}<p>{e.guidance}</p>{link(e.url,"Check instructions")} <button type="button" onClick={()=>select(e.name)}>Review label</button></details>;return <div key={e.name} className="studio-item-card">
             <strong>{e.name}</strong>
             {explanation}
             <p>{hit.match===3?'Direct':'Adjacent'} · {hit.tag} · {byLabel.has(labelKey(e.name))?'Audio #'+audioRank(e.name):'No independent audio rank'}</p>
             <small>{e.guidance} {e.checkedAt&&'Checked '+e.checkedAt}</small>
             <div className="workspace-inline-actions">{link(e.url,'Check instructions')}
             <button type="button" className="workspace-button-secondary" onClick={()=>{
               if(!existing)setRecords(prev=>{const row=prev[e.name]??emptyRow();return {...prev,[e.name]:{...row,notes:{...row.notes,selection:[index]}}}});
               select(e.name);
             }}>{existing?'Review existing pitch':'Prepare this track'}</button></div>
            </div>;
          })}
          {!routes.length&&<p>No listed single-demo route. Review the research list below.</p>}
        </>}
      </article>
    })}</div>
   </section>
   <div className="workflow-content">
    <section className="desk-section"><div className="desk-heading"><h2>Your demos</h2><a href="#demo-pack">Analyse three audio files</a></div>
      <label>Import demo profiles<input type="file" accept=".json,application/json" onChange={async e=>{
       const file=e.currentTarget.files?.[0];e.currentTarget.value='';
       if(!file)return;
       try{
        if(file.size>5000000)throw Error();
        const raw=await file.text();
        const tracks=attachDemoProfiles(campaign,raw);
        const count=tracks.filter((t,i)=>t!==campaign.tracks[i]).length;
        setCampaign(current=>current===campaign?{...current,tracks}:current);
        setNotice(count+' matching profiles available. Check the audio profile count below. Existing profiles are preserved.');
       }catch{setNotice('Import skipped. Check the demo profile format, artist and unique track titles.');}
      }}/></label>
      <small>Local Artuper demo JSON · matches by artist and title. Keeps your links, styles and existing audio profiles.</small>
      <div className="desk-fields"><label>Artist<input value={campaign.artist} onChange={e=>patch({artist:e.target.value})} placeholder="Your artist name"/></label><label>Private playlist URL<input type="url" value={campaign.playlist} onChange={e=>patch({playlist:e.target.value})} placeholder="SoundCloud private listening link"/></label></div>
      <label>One-line bio (optional, factual)<input value={campaign.bio} onChange={e=>patch({bio:e.target.value})} placeholder="Your own short artist introduction"/></label>
      <label className="desk-check"><input type="checkbox" checked={campaign.unreleased} onChange={e=>patch({unreleased:e.target.checked})}/> All tracks are unreleased and available for consideration</label>
      <div className="desk-tracks">{campaign.tracks.map((t,i)=><div className="studio-item-card" key={i}><label>Track title<input value={t.title} onChange={e=>patchTrack(i,{title:e.target.value})}/></label>
       <label>Styles<input value={t.style} onChange={e=>patchTrack(i,{style:e.target.value,confirmed:false})} placeholder="Acid Techno / Hard Trance / Cinematic Techno"/></label>
       <label className="desk-check"><input type="checkbox" checked={t.confirmed} disabled={!t.style.trim()} onChange={e=>patchTrack(i,{confirmed:e.target.checked})}/> I confirm these styles</label>
       <label>Track story (optional)
        <textarea rows={3} maxLength={320} value={t.story??''} placeholder="What moment on the dance floor did you want to capture?" onChange={e=>patchTrack(i,{story:e.target.value})}/>
        <small>{t.story?.length??0}/320 · Replaces the genre sentence when pitching this track alone. Leave blank for automatic text.</small>
       </label>
       <div className="desk-fields"><label>BPM<input type="number" min="40" max="240" value={t.bpm??''} onChange={e=>patchTrack(i,{bpm:e.target.value?Number(e.target.value):undefined})}/></label><label>Individual private link<input type="url" value={t.link??''} onChange={e=>patchTrack(i,{link:e.target.value})} placeholder="Optional"/></label></div>
       {campaign.tracks.length>1&&<button className="workspace-button-secondary" onClick={()=>{if(Object.values(records).some(r=>r.notes.selection.length)){setNotice('Track selection has changed. Review each pitch before sending.');setRecords(old=>Object.fromEntries(Object.entries(old).map(([k,v])=>[k,{...v,notes:{...v.notes,selection:[]},subject:undefined,body:undefined}])));}patch({tracks:campaign.tracks.filter((_,index)=>index!==i)});}}>Remove track</button>}</div>)}</div>
      <div className="workspace-inline-actions"><button className="workspace-button-secondary" disabled={campaign.tracks.length>=10} onClick={()=>patch({tracks:[...campaign.tracks,{title:'',style:campaign.tracks[0]?.style??'',confirmed:false}]})}>Add track</button><button className="workspace-button-secondary" onClick={()=>download('artuper-label-desk-backup.json',JSON.stringify({campaign,records},null,2),'application/json')}>Export campaign & drafts</button></div>
      <small>{storageOK?'Saved in this browser. Private links and drafts are stored locally unless you copy or export them.':'Browser storage is unavailable. Export before leaving.'} Links are not access-tested automatically.</small>
    </section>
    <section className="desk-section"><div className="desk-heading"><h2>Deep label research</h2><button className="workspace-button-secondary" onClick={()=>setShowResearch(v=>!v)}>{showResearch?'Hide research plan':'Expand research plan'}</button></div>
      <p>Search each style and reference artist across independent catalogues, recent releases and official intake pages. Add new verified sources or leads to the directory.</p>
      {showResearch&&<><label>Research styles<input value={extraStyles} placeholder={styles||'e.g. Acid Techno / Hard Trance / Cinematic Techno'} onChange={e=>{setExtraStyles(e.target.value);setReviewed([]);}}/></label><label>Reference artists (comma-separated, optional)<input value={artists} onChange={e=>{setArtists(e.target.value);setReviewed([]);}} placeholder="Artists with a similar sound"/></label>
      <div className="workspace-inline-actions"><button className="workspace-button-primary" disabled={!queries.length} onClick={()=>void copy(researchBrief(researchStyles,artists,new Date().getFullYear(),directory.map(e=>e.name)),'Research brief copied. Paste into a web research assistant, then import returned JSON.')}>Copy deep-research brief</button><span>{reviewed.filter(q=>queries.some(x=>x.query===q)).length}/{queries.length} searches reviewed</span></div>
      <div className="desk-query-list">{queries.map(q=><div key={q.query}><label className="desk-check"><input type="checkbox" checked={reviewed.includes(q.query)} onChange={e=>setReviewed(old=>e.target.checked?[...old,q.query]:old.filter(x=>x!==q.query))}/>{q.source}</label><a href={q.url} target="_blank" rel="noreferrer">{q.query}</a></div>)}</div>
      <small>These are live search links and a research brief, not an automated crawler. Imported results need review. Search shares only the entered genres and reference artists, not demo links.</small></>}
      <LiveResearchPanel queries={queries} styles={researchStyles} directory={directory} ranked={ranked.map(r=>r.entry)} entry={entry} tracks={campaign.tracks} evidence={evidence} setEvidence={setEvidence} imported={imported} setImported={setImported} onReference={setReference}/>
      <PrivateLabelResearch rows={imported} onChange={setImported} style={researchStyles}/>
    </section>
    <section className="desk-section"><h2>Compare actual audio</h2><AcousticMatchPanel tracks={campaign.tracks} patchTrack={patchTrack} refs={refs} setRefs={setRefs} labels={directory.map(e=>e.name).sort()} selected={selected}/><CatalogueVibePanel rows={catalogue} setRows={setCatalogue} labels={directory.map(e=>e.name)} selected={selected}/><small>Priority uses the strongest demonstrated track–label match; profile coverage and catalogue metadata are shown separately. No audio evidence means provisional.</small></section>
    <section className="desk-section"><h2>Submission shortlist</h2>
      <div className="desk-stats"><span><strong>{directory.length}</strong> directory labels</span><span><strong>{ranked.length}</strong> style leads</span><span><strong>{ranked.filter(r=>r.direct>0).length}</strong> direct tags</span><span><strong>{stats.filter(r=>r.stage==='sent'||r.sentAt).length}</strong> sent</span></div>
      <div className="desk-fields"><label>Find label<input type="search" value={filter} onChange={e=>{setFilter(e.target.value);setLimit(15);}} placeholder="Label name"/></label><label>Sort<select value={sort} onChange={e=>setSort(e.target.value as 'fit'|'prestige'|'acoustic'|'catalogue'|'priority')}><option value="priority">Submission priority</option><option value="fit">Musical fit first</option><option value="prestige">Prestige first</option><option value="catalogue" disabled={!metadataRanks.length}>Recent catalogue evidence first</option><option value="acoustic" disabled={!acousticRanks.length}>Acoustic comparison first</option></select></label><label>Stage<select value={stageFilter} onChange={e=>setStageFilter(e.target.value as typeof stageFilter)}><option value="all">All stages</option>{Object.entries(statuses).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label></div>
      <div className="workspace-inline-actions"><label>Search mode<select value={mode} onChange={e=>{setMode(e.target.value as SearchMode);setLimit(15)}}>{['Precision','Balanced','Discovery'].map(m=><option key={m}>{m}</option>)}</select></label><small>{mode==='Precision'?'Direct style only. Check audio evidence separately.':mode==='Balanced'?'Direct and related catalogue styles.':'Includes exploratory crossover styles for research.'} Saved contacts and name searches stay visible.</small><label className="desk-check"><input type="checkbox" checked={routeOnly} onChange={e=>setRouteOnly(e.target.checked)}/> Listed demo routes only</label><button className="workspace-button-secondary" onClick={()=>download('artuper-label-matches.csv',makeDemoPackCsv(ranked,campaign.tracks),'text/csv;charset=utf-8')} disabled={!ranked.length}>Export all {ranked.length} matches</button></div>
      <p>{visible.length} labels in this view. Fit is based on catalogue tags, not an acceptance prediction.</p>
      <div className="desk-shortlist">{visible.slice(0,limit).map(r=>{const p=labelProfile(r.entry);return <button key={r.entry.name} className={'desk-label-row'+(selected===r.entry.name?' selected':'')} onClick={()=>select(r.entry.name)}><span><strong>{r.entry.name}</strong><small>{!r.coverage?'Outside current matches':r.tracks.some(m=>m.basis==='Exploratory crossover')?'D · Explore only':r.direct?(vibeByName.get(r.entry.name)?.semanticReady?'A · Direct + audio evidence':'B · Direct style'):'C · Related style'} {r.tracks.filter(m=>m.match).map(m=>m.tag).join(' · ')}</small><small>{p?.tier??'Not assessed'} · {closed(r.entry)?'Closed / hold':r.entry.route==='submission'?'Listed demo route':'Research route'}</small></span><span><small>{styles?r.coverage+'/'+campaign.tracks.length+' tracks · '+r.direct+' direct':'Unranked'}</small><small>{statuses[records[r.entry.name]?.stage??'research']}</small>{evidence[r.entry.name]&&<small>{evidenceSummary(evidence[r.entry.name])}</small>}{metadataByName.get(r.entry.name)&&<small>Catalogue metadata match · {metadataByName.get(r.entry.name)?.matched}/{campaign.tracks.length} demos · {metadataByName.get(r.entry.name)?.references} release sources</small>}{vibeByName.get(r.entry.name)&&<small>Vibe priority {vibeByName.get(r.entry.name)?.priority}/100 · {vibeByName.get(r.entry.name)?.evidence}</small>}{acousticByName.get(r.entry.name)&&<small>Acoustic feature match {acousticByName.get(r.entry.name)?.score}/100 · {acousticByName.get(r.entry.name)?.references} refs</small>}</span></button>})}</div>
      {visible.length>limit&&<button className="workspace-button-secondary" onClick={()=>setLimit(v=>v+30)}>Show more ({visible.length-limit})</button>}
    </section>
    <section className="desk-section" id="label-pitch-editor"><h2>{entry?'Pitch to '+entry.name:'Personalised pitch'}</h2>
     {!entry?<p>Select a label above to prepare and save a dedicated pitch.</p>:<>
      <div className="studio-item-card"><p>{entry.evidence}</p><p>{link(entry.evidenceUrl,'Catalogue evidence')} · {link(researchSearch(entry.name,'latest releases Beatport Bandcamp'),'Recent releases')} · {link(entry.url,entry.route==='submission'?'Open demo instructions':'Research route')} · {link(researchSearch(entry.name,'official demo submissions contact A&R'),'Find current demo route')}</p>
       <LabelIntelligence entry={entry}/><p><strong>Submission guidance:</strong> {entry.guidance}</p>
       {entry.importedEvidence&&<p><strong>Imported research (unverified):</strong> {entry.importedEvidence.referenceArtist} {entry.importedEvidence.referenceTitle} {link(entry.importedEvidence.referenceUrl??'','Reference')} {link(entry.importedEvidence.submissionEvidenceUrl??'','Candidate route')} {entry.importedEvidence.submissionNotes}</p>}
       {matchByName.get(entry.name)&&<ul>{campaign.tracks.map((t,i)=><li key={i}>{t.title||'Track '+(i+1)}: {matchByName.get(entry.name)?.tracks[i]?.tag||'No tag match'}</li>)}</ul>}
      </div>
      <EvidenceDetails entry={entry} rows={evidence[entry.name]??[]} tracks={campaign.tracks} onReference={setReference} onContact={setContact}/>
      <div className="desk-fields"><label>Recipient name (only if known)<input value={notes.recipient} onChange={e=>note({recipient:e.target.value})} placeholder="A&R name, or leave empty"/></label><label>Tone<select value={notes.tone} onChange={e=>note({tone:e.target.value as PitchNotes['tone']})}><option value="direct">Direct & natural</option><option value="warm">Slightly warmer</option><option value="brief">Very short</option></select></label></div>
      <fieldset><legend>Select tracks for this label {rules?.individual?'(individual upload)':''}</legend>{campaign.tracks.map((t,i)=><label className="desk-check" key={i}><input type={rules?.individual?'radio':'checkbox'} name="selected-track" checked={notes.selection.length?notes.selection.includes(i):rules?.individual?i===0:true} onChange={e=>{const current=notes.selection.length?notes.selection:rules?.individual?[0]:campaign.tracks.map((_,j)=>j);note({selection:rules?.individual?[i]:e.target.checked?[...current,i]:current.filter(j=>j!==i).length?current.filter(j=>j!==i):[-1]});}}/>{t.title||'Track '+(i+1)}</label>)}</fieldset>
      {suggestion&&<fieldset>
        <legend>Catalogue suggestion · {suggestion.genre}</legend>
        {link(suggestion.referenceUrl,suggestion.reference)} {suggestion.released}
        <p>{suggestion.observation}</p>
        <button type="button" disabled={!!notes.personalLine.trim()} onClick={()=>{
          if((notes.reference||notes.observation||notes.referenceUrl)&&!confirm('Replace the current release and observation?'))return;
          note({reference:suggestion.reference,referenceUrl:suggestion.referenceUrl,observation:suggestion.observation,confirmed:false});
        }}>Use as draft</button>
        <small>{notes.personalLine.trim()?'Your personal line takes precedence. Clear it to use this suggestion.':'Check the source and confirm the wording below before it appears in the pitch.'}</small>
      </fieldset>}
      {arContacts.length>0&&<fieldset><legend>A&amp;R · verify recipient</legend>
        {arContacts.map(person=><div key={person.url+person.name}>
          {link(person.url,person.name)} · {person.role}
          <button type="button" disabled={!notes.routeChecked||!validContact(notes)||notes.recipient===person.name}
            onClick={()=>{if(confirm('Have you verified that '+person.name+' handles demos at '+notes.contactValue+'? This replaces the greeting.'))note({recipient:person.name});}}>
            Use name in greeting
          </button>
        </div>)}
        <small>Verify the submission destination below first. For shared inboxes, leave the recipient blank.</small>
      </fieldset>}
      <div className="desk-fields"><label>Reference release / artist<input value={notes.reference} onChange={e=>note({reference:e.target.value,confirmed:false})} placeholder="A release you actually checked"/></label><label>Evidence URL<input type="url" value={notes.referenceUrl} onChange={e=>note({referenceUrl:e.target.value,confirmed:false})} placeholder="Official catalogue or Beatport release"/></label></div>
      <label>Your own observation (a complete, honest sentence)<textarea rows={2} value={notes.observation} onChange={e=>note({observation:e.target.value,confirmed:false})} placeholder="e.g. The trance-like breakdown against the driving kick on [release] made me think of these tracks."/></label>
      <label className="desk-check"><input type="checkbox" disabled={!notes.reference.trim()||!safeWebUrl(notes.referenceUrl)||!notes.observation.trim()} checked={notes.confirmed} onChange={e=>note({confirmed:e.target.checked})}/> I checked the release and this is my genuine observation</label>
      {!rules?.individual&&!rules?.upload&&campaign.tracks.length>1&&<label className="desk-check"><input type="checkbox" checked={!!notes.includePack} onChange={e=>note({includePack:e.target.checked})}/>Lead with the first selected track and share the full playlist (including unselected tracks)</label>}<label>Optional personal line (replaces the reference line)<textarea rows={2} value={notes.personalLine} onChange={e=>note({personalLine:e.target.value})} placeholder="Why you're sending to this particular label"/></label>
      <div className="studio-item-card"><h4>Verified submission destination</h4>
      <div className="desk-fields"><label>Contact channel<select value={notes.contactType??'form'} onChange={e=>note({contactType:e.target.value as PitchNotes['contactType'],contactValue:'',routeChecked:false,routeCheckedAt:undefined})}><option value="form">Official form / portal</option><option value="email">Demo email</option><option value="instagram">Instagram (only if officially invited)</option></select></label><label>Exact destination<input value={notes.contactValue??''} onChange={e=>note({contactType:notes.contactType??'form',contactValue:e.target.value,routeChecked:false,routeCheckedAt:undefined})} placeholder={notes.contactType==='email'?'demos@label…':'https://…'}/></label></div>
      <label>Official evidence URL<input type="url" value={notes.contactSource??''} onChange={e=>note({contactSource:e.target.value,routeChecked:false,routeCheckedAt:undefined})}/></label>
      {entry.contactHint&&<button className="workspace-button-secondary" onClick={()=>note({contactType:entry.contactHint!.channel,contactValue:entry.contactHint!.value,contactSource:entry.contactHint!.source,routeChecked:false,routeCheckedAt:undefined})}>Use published contact candidate</button>}{entry.route==='submission'&&!entry.contactHint&&<button className="workspace-button-secondary" onClick={()=>note({contactType:'form',contactValue:entry.url,contactSource:entry.url,routeChecked:false,routeCheckedAt:undefined})}>Use listed route as candidate</button>}
      <label className="desk-check"><input type="checkbox" checked={notes.routeChecked} disabled={!validContact(notes)} onChange={e=>note({routeChecked:e.target.checked,routeCheckedAt:e.target.checked?new Date().toISOString():undefined})}/> I verified this destination and current submission instructions on the official source</label>
      {notes.routeCheckedAt&&<small>Verified by you on {new Date(notes.routeCheckedAt).toLocaleDateString()}. Confirm again if policy or address changes.</small>}
      {notes.routeChecked&&validContact(notes)&&notes.contactType!=='email'&&link(notes.contactValue??'','Open confirmed destination')}
      </div>
      {!noFollowUp&&<label className="desk-check"><input type="checkbox" checked={!!notes.followupAllowed} onChange={e=>note({followupAllowed:e.target.checked})}/> The official policy explicitly permits one follow-up (after at least 21 days)</label>}
      {rules?.exclusive&&<label className="desk-check"><input type="checkbox" checked={notes.exclusiveClear} onChange={e=>note({exclusiveClear:e.target.checked})}/> I can offer these demos exclusively; no conflicting submissions</label>}
      {rules?.individual&&<p>{rules.upload?'Use the required single-track uploader. A playlist is not a substitute. The pitch below is optional text for the form.':'This label reviews one track at a time; use the individual private link.'}</p>}
      {warnings.length>0&&<div className="desk-warning" role="status"><strong>Before sending</strong><ul>{warnings.map(w=><li key={w}>{w}</li>)}</ul></div>}
      <div className="desk-heading"><h3>Draft in English</h3><button className="workspace-button-secondary" onClick={()=>{setDraftEdit(v=>!v);if(!draftEdit)update({subject,body,draftBasis:basis});}}>{draftEdit?'Done editing':'Edit draft'}</button></div>
      <label>Subject<input value={subject} readOnly={!draftEdit} onChange={e=>update({subject:e.target.value})}/></label><label>Message<textarea rows={10} value={body} readOnly={!draftEdit} onChange={e=>update({body:e.target.value})}/></label>
      {record.body!==undefined&&<p><small>Custom edits are saved; regenerate if you change the selected tracks or notes.</small> <button className="workspace-button-secondary" onClick={()=>{update({subject:undefined,body:undefined,draftBasis:undefined});setDraftEdit(false);}}>Regenerate from current details</button></p>}
      <div className="workspace-inline-actions"><button disabled={!subject} onClick={()=>void copy(subject,'Subject copied.')}>Copy subject</button><button className="workspace-button-primary" disabled={!body||!!(entry&&closed(entry))} onClick={()=>void copy(body,'Message copied. Review and send yourself.')}>Copy message</button>{draftUrl&&<><DirectMail key={selected} to={notes.contactValue!} subject={subject} body={body} done={()=>{const sentAt=new Date().toISOString();if(!logSubmission({kind:'Label',name:entry.name,artist:campaign.artist,tracks:selectedTracks(campaign,notes,entry).map(t=>t.title),channel:notes.contactType??'form',destination:notes.contactValue??'',source:notes.contactSource??'',subject,sentAt,followupAllowed:!!notes.followupAllowed&&!noFollowUp})){setNotice('Sent via Gmail. Local history failed. Check Sent before retrying.');return;}update({stage:'sent',sentAt,subject,body,draftBasis:basis});setNotice('Sent via Gmail.');}}/><button type="button" className="workspace-button-primary" onClick={()=>window.open(draftUrl,'_blank','noopener,noreferrer')}>Open Gmail for {entry.name}</button><small>One recipient · {notes.contactValue}. Review the sending account and send in Gmail. Mark sent here only after sending.</small></>}{draftUrl&&<a href={'mailto:'+encodeURIComponent(notes.contactValue??'')+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body)}>Open email draft</a>}<button disabled={warnings.length>0||!body||!!record.sentAt} onClick={()=>{update({stage:'ready'});setNotice('Marked ready, not sent.');}}>Mark ready</button><button disabled={warnings.length>0||!body||!!record.sentAt} onClick={()=>{const sentAt=new Date().toISOString();if(!logSubmission({kind:'Label',name:entry.name,artist:campaign.artist,tracks:selectedTracks(campaign,notes,entry).map(t=>t.title),channel:notes.contactType??'form',destination:notes.contactValue??'',source:notes.contactSource??'',subject,sentAt,followupAllowed:!!notes.followupAllowed&&!noFollowUp})){setNotice('Could not save submission history.');return;}update({stage:'sent',sentAt,subject,body,draftBasis:basis});setNotice('Marked sent manually. No message was sent by Artuper.');}}>Mark sent</button></div>
      <label>Submission status<select value={record.stage} onChange={e=>{const stage=e.target.value as Stage;if(stage==='sent'||stage==='ready')return;if(record.sentAt&&['reply','passed','signed'].includes(stage)){setNotice('Record the actual outcome in Reply Center to preserve the timeline.');location.hash='#reply-center';return;}update({stage});}}>{Object.entries(statuses).map(([id,label])=><option key={id} value={id} disabled={id==='sent'&&record.stage!=='sent'||id==='ready'&&record.stage!=='ready'}>{label}</option>)}</select></label>
      {record.sentAt&&<p>Marked sent on {new Date(record.sentAt).toLocaleDateString()}. {noFollowUp?'This label discourages follow-ups; wait for its reply.':record.followedAt?'Follow-up recorded.':'Record responses in Reply Center. Follow up only if the label explicitly permits it.'}</p>}

     </>}
    </section>
    <section className="desk-section"><details><summary>Reset campaign</summary><p>Clears local track links, pitches and statuses; imported research stays intact.</p>{confirmClear?<div className="workspace-inline-actions"><button onClick={()=>{setCampaign(blankCampaign());setRecords({});setSelected('');setConfirmClear(false);}}>Confirm reset</button><button onClick={()=>setConfirmClear(false)}>Cancel</button></div>:<button onClick={()=>setConfirmClear(true)}>Reset campaign</button>}</details></section>
    {notice&&<p className="desk-notice" role="status" onClick={()=>setNotice('')}>{notice}</p>}
   </div>
  </article>
 </main>;
}

type AuthResponse={access_token?:string};
type GoogleIdentity={accounts:{oauth2:{initTokenClient:(config:{client_id:string;scope:string;prompt:string;callback:(r:AuthResponse)=>void;error_callback:()=>void})=>{requestAccessToken:()=>void}}}};
type Letter={to:string;subject:string;body:string;done:()=>void};
function DirectMail({to,subject,body,done,batch}:{batch?:Letter[];to:string;subject:string;body:string;done:()=>void}){
 const [client,setClient]=useState(()=>localStorage.getItem('artuper.google.client')||'');
 const [busy,setBusy]=useState(false),[status,setStatus]=useState('');
 const jobs=batch??[{to,subject,body,done}];
 function start(){
  if(busy||new Set(jobs.map(j=>j.to.toLowerCase())).size!==jobs.length){setStatus('Duplicate recipient or send in progress.');return;}
  if(!/^\d+-[a-z0-9-]+\.apps\.googleusercontent\.com$/i.test(client)){setStatus('Enter a Google web client ID.');return;}
  if(!confirm('Send '+jobs.length+' separate email(s) using the Google account you select? Verify current links before approving.\n\n'+jobs.map(j=>j.to+'\n'+j.subject+'\n'+j.body).join('\n\n——\n\n')))return;
  localStorage.setItem('artuper.google.client',client);
  setBusy(true);setStatus('Connecting to Google…');
  const fail=()=>{setBusy(false);setStatus('Google connection cancelled or unavailable.');};
  const run=()=>{
   const google=(window as Window & {google?:GoogleIdentity}).google;
   if(!google)return fail();
   try{google.accounts.oauth2.initTokenClient({client_id:client,scope:'https://www.googleapis.com/auth/gmail.send',prompt:'select_account',error_callback:fail,callback:async r=>{
    if(!r.access_token)return fail();
    try{
     for(const {to,subject,body,done} of jobs){
     const key='artuper.delivery.'+to.toLowerCase()+'-'+subject;
     if(localStorage.getItem(key)){setStatus('Check Gmail Sent. Duplicate blocked.');return;}
     const raw=singleMail(to,subject,body);
     localStorage.setItem(key,'pending');
     const res=await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{method:'POST',headers:{Authorization:'Bearer '+r.access_token,'Content-Type':'application/json'},body:JSON.stringify({raw})});
     if(!res.ok&&res.status<500){localStorage.removeItem(key);setStatus('Gmail rejected the message ('+res.status+'). Check Gmail API access.');return;}
     const data=await res.json();
     if(!res.ok||!data.id)throw Error();
     localStorage.setItem(key,data.id);setStatus('Sent through Gmail to '+to);done();}
    }catch{setStatus('Check Gmail Sent before sending again. Delivery or local logging could not be confirmed.');}finally{setBusy(false);}
   }}).requestAccessToken();}catch{fail();}
  };
  if('google' in window)run();else{const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.onload=run;script.onerror=fail;document.head.appendChild(script);}
 }
 return <details><summary>Send directly via Gmail</summary><label>Google OAuth web client ID for {location.origin} (Gmail API enabled, never a secret)<input value={client} onChange={e=>setClient(e.target.value.trim())}/></label><button type="button" disabled={busy} onClick={start}>Review and send · {jobs.length} email(s)</button><p role="status">{status}</p></details>;
}

const roleNames={ar:'A&R / signings',credit:'A&R credit · reconfirm',lead:'Founder / management',group:'Parent group only'};
export function researchRows(directory:DirectoryEntry[],closed:(e:DirectoryEntry)=>boolean) {
 const routes=new Map<string,string[]>();
 for(const e of directory)if(e.route==='submission'&&!e.privateResearch)
   routes.set(e.url,[...(routes.get(e.url)??[]),e.name]);
 return directory.map(e=>{
   const card=e.privateResearch?undefined:getResearch(e.name);
   const people=card?.people??[];
   const kind=people.at(0)?.kind??'missing';
   const shared=e.privateResearch?[]:(routes.get(e.url)??[]).filter(n=>n!==e.name);
   const rule=labelRules(e);
   const paused=closed(e)||e.name==='Drumcode';
   const route=paused?'Hold · check intake':rule.research?'Research only':e.guidance.startsWith('Manual email only')?'Manual email only':rule.exclusive?'Review exclusivity':rule.min>1?'Multiple tracks required':card?.demo?'Demo email listed':e.url.includes('labelradar.com/')?'LabelRadar':'Review submission page';
   const single=!paused&&!rule.research&&!rule.exclusive&&rule.min===1;
   return {e,card,people,kind,shared,route,single,paused} as const;
 }).sort((a,b)=>['ar','credit','lead','group','missing'].indexOf(a.kind)-['ar','credit','lead','group','missing'].indexOf(b.kind)||a.e.name.localeCompare(b.e.name));
}
type ResearchRow=ReturnType<typeof researchRows>[number];
export function peopleCsv(rows:ResearchRow[]){
 const headings=['Label','Catalogue styles','People review','Scope','Names and credits','Role sources','Route','Policy / research page','Policy notes','Shared route with','Demo email candidates','Email source','Business only','Business source','Instagram','Instagram scope','Instagram source','LinkedIn','LinkedIn scope','Portal to recheck','Portal source','Portal note'];
 const lines=rows.map(({e,card,people,kind,route,shared})=>[
   e.name,e.exactStyles.join(' / '),card?peopleReviewed:'',kind==='missing'?'Unconfirmed':roleNames[kind],
   people.map(p=>p.name+' — '+p.role).join(' | '),people.map(p=>p.name+' — '+[p.url,p.extra].filter(Boolean).join(' ')).join(' | '),
   route,safeWebUrl(e.url),e.guidance,shared.join(' / '),[card?.demo?.email,card?.demo?.other].filter(Boolean).join(' / '),card?.demo?.source,
   card?.business?.email,card?.business?.source,card?.ig?'https://www.instagram.com/'+card.ig.handle+'/':'',card?.ig?.scope,card?.ig?.source,card?.li?.url,card?.li?.scope,
   card?.lead?.url,card?.lead?.source,card?.lead?.note
 ]);
 return '\uFEFF'+[headings,...lines].map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
function PeopleFinder({directory,select,closed}:{directory:DirectoryEntry[];select:(name:string)=>void;closed:(e:DirectoryEntry)=>boolean}){
 const [query,setQuery]=useState(''),[scope,setScope]=useState('all'),[route,setRoute]=useState('all'),[limit,setLimit]=useState(12);
 const [open,setOpen]=useState(()=>typeof window!=='undefined'&&new URLSearchParams(window.location.hash.split('?')[1]??'').get('finder')==='1');
 const term=query.trim().toLowerCase();
 const rows=researchRows(directory,closed);
 const hits=rows.filter(({e,card,people,kind,single,paused,shared})=>
   (scope==='all'||scope===kind||scope==='social'&&!!(card?.li||card?.ig)||scope==='business'&&!!card?.business)&&
   (route==='all'||route==='single'&&single||route==='mail'&&!!card?.demo&&!paused||route==='shared'&&shared.length>0||route==='hold'&&paused||route==='research'&&e.route==='research'&&!paused)&&
   (!term||[e.name,...e.exactStyles,...(e.relatedStyles??[]),...people.flatMap(p=>[p.name,p.role]),card?.demo?.email,card?.demo?.other,card?.business?.email,card?.ig?.handle,card?.li?.scope].join(' ').toLowerCase().includes(term)));
 const named=rows.filter(r=>r.kind!=='missing'&&r.kind!=='group').length;
 const direct=rows.filter(r=>r.kind==='ar').length;
 const count=(kind:string)=>rows.filter(r=>r.kind===kind).length;
 return <section className="desk-section" id="people-finder"><details open={open} onToggle={ev=>setOpen(ev.currentTarget.open)}>
  <summary style={{cursor:'pointer'}}>A&amp;R Finder · {directory.length} labels · {direct} with named A&amp;R or signings staff</summary>
  <div className="desk-stats" style={{marginTop:16}}>
   <span><strong>{named}</strong>Label-level names</span>
   <span><strong>{count('group')}</strong>Parent only</span>
   <span><strong>{count('missing')}</strong>Unconfirmed</span>
   <span><strong>{rows.filter(r=>r.card?.demo).length}</strong>Demo email listed</span>
  </div>
  <p>Public profiles reviewed {peopleReviewed}. Roles can change. An A&amp;R credit does not imply permission to send a demo. Check the current submission policy and use one destination per label.</p>
  <div className="desk-fields">
   <label>Search labels, names, genres or email<input type="search" value={query} onChange={ev=>{setQuery(ev.target.value);setLimit(12)}} placeholder="Acid techno, label or person"/></label>
   <label>Profile<select value={scope} onChange={ev=>{setScope(ev.target.value);setLimit(12)}}>
    <option value="all">All profiles</option>{Object.entries(roleNames).map(([v,n])=><option key={v} value={v}>{n} ({count(v)})</option>)}
    <option value="missing">No confirmed name</option><option value="social">Instagram or LinkedIn</option><option value="business">Business email</option>
   </select></label>
   <label>Demo route<select value={route} onChange={ev=>{setRoute(ev.target.value);setLimit(12)}}>
    <option value="all">All routes</option><option value="single">Single demo · check policy</option><option value="mail">Demo email listed</option><option value="shared">Shared destination</option><option value="research">Needs research</option><option value="hold">On hold</option>
   </select></label>
  </div>
  <div className="desk-heading" style={{marginTop:12}}><strong aria-live="polite">{hits.length} of {directory.length} labels</strong>
   <div className="workspace-inline-actions"><button type="button" onClick={()=>{setScope('all');setRoute('all');setQuery('');setLimit(12)}}>Reset</button>
    <button type="button" disabled={!hits.length} onClick={()=>download('artuper-ar-'+peopleReviewed+'.csv',peopleCsv(hits),'text/csv;charset=utf-8')}>Export {hits.length} to CSV</button></div>
  </div>
  {!hits.length&&<p>No label matches these filters.</p>}
  {hits.slice(0,limit).map(({e,card,people,shared,route,paused})=>{
    const policy=safeWebUrl(e.url);
    return <article className="studio-item-card" key={e.name} style={{overflowWrap:'anywhere'}}>
     <div className="desk-heading"><h3>{e.name}</h3><strong>{route}</strong></div>
     <small>{e.exactStyles.join(' · ')}</small>
     {people.map(p=><div key={p.name} style={{marginTop:9}}><strong>{p.name}</strong> · {p.role} <a href={p.url} target="_blank" rel="noreferrer">Role source</a>{p.extra&&<> · <a href={p.extra} target="_blank" rel="noreferrer">More evidence</a></>}</div>)}
     {!people.length&&<p>{card?'No public role confirmed in this review.':'Outside the reviewed directory.'}</p>}
     <p className={paused||e.guidance.startsWith('Manual email only')?'desk-warning':''}>{e.guidance}</p>
     {shared.length>0&&<p className="desk-warning">Shared destination with {shared.join(', ')}. Choose one imprint and check previous submissions.</p>}
     {card?.demo&&!paused&&<div><strong>Demo email</strong> · {card.demo.email}{card.demo.other&&<> or {card.demo.other}</>} · <a href={card.demo.source} target="_blank" rel="noreferrer">Instructions</a></div>}
     {card?.business&&<div><strong>Business enquiries only</strong> · {card.business.email} · <a href={card.business.source} target="_blank" rel="noreferrer">Contact source</a></div>}
     {card?.lead&&<p>{card.lead.note} <a target="_blank" rel="noreferrer" href={card.lead.url}>Check portal</a> · <a target="_blank" rel="noreferrer" href={card.lead.source}>Portal source</a></p>}
     <div className="workspace-inline-actions">
      {card?.ig&&<><a href={'https://www.instagram.com/'+card.ig.handle+'/'} target="_blank" rel="noreferrer">Instagram · {card.ig.scope}</a><a href={card.ig.source} target="_blank" rel="noreferrer">IG source</a></>}
      {card?.li&&<a href={card.li.url} target="_blank" rel="noreferrer">LinkedIn · {card.li.scope}</a>}
      {policy&&<a href={policy} target="_blank" rel="noreferrer">{e.route==='research'?'Research page':'Demo policy'}</a>}
      {card&&<a href={'https://www.google.com/search?q='+encodeURIComponent('"'+e.name+'" "A&R" record label team interview')} target="_blank" rel="noreferrer">Research role</a>}
      <button type="button" onClick={()=>select(e.name)}>Review label &amp; demo policy</button>
     </div>
    </article>
   })}
  {hits.length>limit&&<button type="button" className="workspace-button-secondary" onClick={()=>setLimit(limit+12)}>Show next {Math.min(12,hits.length-limit)}</button>}
 </details></section>
}
