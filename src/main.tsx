import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';
import {analyzeAudio,type AudioReport} from './audio';
const campaignPlans = {
  Meta: {
    audience: 'Start with listeners interested in your genre and similar artists. Focus on the locations where you already see listener activity.',
    first: 'Short vertical video',
    second: 'Alternate hook for the same audience',
    callToAction: 'Hear the track and follow for the next release.',
  },
  YouTube: {
    audience: 'Start with listeners watching videos about your genre and similar artists. Focus on the locations where you already see listener activity.',
    first: 'Main video teaser',
    second: 'Alternate opening for the same audience',
    callToAction: 'Listen to the full track and subscribe for the next release.',
  },
};

const currency = new Intl.NumberFormat('en-PL', { style: 'currency', currency: 'PLN' });

function CampaignPreview({ artist, filename, channel, budget }: {
  artist: string;
  filename: string;
  channel: keyof typeof campaignPlans;
  budget: number;
}) {
  const [copyStatus, setCopyStatus] = useState('');
  const plan = campaignPlans[channel];
  const cents = Math.round(budget * 100);
  const first = Math.round(cents * 0.7);
  const title = filename.replace(/\.[^.]+$/, '').trim().replace(/^.+?\s+[-–—]\s+/, '') || filename;
  const ad = 'Discover “' + title + '” by ' + artist + '. ' + plan.callToAction;

  async function copyAd() {
    try {
      await navigator.clipboard.writeText(ad);
      setCopyStatus('Ad copy copied.');
    } catch {
      setCopyStatus('Select the ad text to copy it manually.');
    }
  }

  return (
    <div>
      <h3>{title} · {artist} · {channel}</h3>
      <dl>
        <dt><strong>Campaign objective</strong></dt>
        <dd>Drive visits to the track page. Compare the cost per visit across the two creatives.</dd>
        <dt><strong>Audience</strong></dt>
        <dd>{plan.audience}</dd>
        <dt><strong>Suggested budget · {currency.format(cents / 100)}</strong></dt>
        <dd>{plan.first} · {currency.format(first / 100)}</dd>
        <dd>{plan.second} · {currency.format((cents - first) / 100)}</dd>
        <dt><strong>Ad copy</strong></dt>
        <dd>{ad}</dd>
      </dl>
      <button type="button" onClick={copyAd}>Copy ad text</button>
      <p role="status">{copyStatus}</p>
      <small>Local preview only. Nothing launched or saved.</small>
    </div>
  );
}

function AudioAnalysis({file}:{file:File}){
 const [genre,setGenre]=useState('');
 const [mood,setMood]=useState('');
 const [references,setReferences]=useState('');
 const [url,setUrl]=useState('');
 React.useEffect(()=>{const u=URL.createObjectURL(file);setUrl(u);return()=>URL.revokeObjectURL(u)},[file]);
 const player=React.useRef<HTMLAudioElement>(null);
 const stopAt=React.useRef<number|null>(null);
 const stamp=(n:number)=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
 function playClip(start:number,end:number){if(player.current){player.current.currentTime=start;stopAt.current=end;void player.current.play().catch(()=>{});}}
 function exportReport(){if(!report)return;const u=URL.createObjectURL(new Blob([JSON.stringify({filename:file.name,report,artistConfirmed:{genre,mood,references}},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='artuper-music-report.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}

 const [report,setReport]=useState<AudioReport|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 async function run(){setBusy(true);setError('');setReport(null);try{setReport(await analyzeAudio(file));}catch(e){setError(e instanceof Error?e.message:'Unable to decode audio. Try WAV or MP3.');}finally{setBusy(false);}}
 return <div><button disabled={busy} onClick={run}>{busy?'Analyzing audio…':'Analyze track'}</button>{error&&<p role="alert">{error}</p>}{report&&<div><h3>Audio report</h3><svg viewBox="0 0 384 80" width="100%" role="img" aria-label="Audio waveform">{report.waveform.map((v,i)=><rect key={i} x={i*4} y={40-Math.min(39,v*39)} width="3" height={Math.max(1,Math.min(78,v*78))} fill="#c5f56b"/>)}</svg><dl><dt>Estimated tempo</dt><dd>{report.bpm===null?'Uncertain':report.bpm+' BPM'} · rhythmic correlation {Math.round(report.confidence*100)}%</dd><dt>Duration</dt><dd>{Math.floor(report.duration/60)}:{String(Math.floor(report.duration%60)).padStart(2,'0')}</dd><dt>RMS level / sample peak</dt><dd>{report.rmsDb.toFixed(1)} / {report.peakDb.toFixed(1)} dBFS</dd><dt>Level variation (10th–90th percentile)</dt><dd>{report.dynamicRange.toFixed(1)} dB</dd><dt>Approximate spectral balance</dt><dd>{['Low','Mid','High'].map((name,i)=><div key={name}>{name} · {report.bands[i].toFixed(0)}% <progress max={100} value={report.bands[i]}/></div>)}</dd><dt>Decoded audio</dt><dd>{report.sampleRate} Hz · {report.channels} channels</dd></dl><h3>Music profile</h3><dl><dt>Estimated musical key</dt><dd>{report.profile.key??'Uncertain'}</dd><dt>Signal character</dt><dd>{report.profile.activity} · {report.profile.brightness}</dd></dl><h3>Promotional clip candidates</h3><audio ref={player} src={url} controls onTimeUpdate={()=>{if(player.current&&stopAt.current!==null&&player.current.currentTime>=stopAt.current){player.current.pause();stopAt.current=null;}}}/>{report.profile.clips.map(c=><button key={c.start} onClick={()=>playClip(c.start,c.end)}>Play {stamp(c.start)}–{stamp(c.end)} · relative energy rank {c.score}/100</button>)}<small>Ranked by signal level and contrast, not predicted virality.</small><h3>Artist-confirmed context</h3><label>Genre / subgenre<input value={genre} onChange={e=>setGenre(e.target.value)} placeholder="e.g. peak-time techno"/></label><label>Mood<input value={mood} onChange={e=>setMood(e.target.value)} placeholder="e.g. dark, euphoric"/></label><label>Similar artists<input value={references} onChange={e=>setReferences(e.target.value)} placeholder="Your reference artists"/></label><small>Automatic genre, mood and artist similarity models are not connected. These fields are manual.</small><button onClick={exportReport}>Export music report (JSON)</button><small>Signal estimates, not LUFS. Tempo may be half/double the musical tempo. No audio leaves your browser.</small></div>}</div>
}
function App(){
 const [track,setTrack]=useState<File|null>(null);
 const [artist,setArtist]=useState('');
 const [budget,setBudget]=useState('0');
 const [channel,setChannel]=useState<keyof typeof campaignPlans>('Meta');
 const [draft,setDraft]=useState(false);
 return <main><header><strong>artuper.</strong><span>Prototype · No live advertising</span></header><h1>Grow real fans.</h1><p>Build your next music campaign.</p><section><h2>01 / Your release</h2><label>Artist<input value={artist} onChange={e=>{setArtist(e.target.value);setDraft(false)}} placeholder="Artist name"/></label><label>Audio file<input type="file" accept="audio/*,.wav,.mp3,.flac" onChange={e=>{setTrack(e.target.files?.[0]??null);setDraft(false)}}/></label><p>{track?track.name+' · '+(track.size/1048576).toFixed(1)+' MB · selected locally':'No track selected'}</p><small>Files are processed locally and are not uploaded.</small>{track&&<AudioAnalysis key={track.name+track.size+track.lastModified} file={track}/> }</section><section><h2>02 / Campaign draft</h2><label>Channel<select value={channel} onChange={e=>{setChannel(e.target.value as keyof typeof campaignPlans);setDraft(false)}}><option>Meta</option><option>YouTube</option></select></label><label>Total budget (PLN)<input type="number" min="0" max="100000" value={budget} onChange={e=>{setBudget(e.target.value);setDraft(false)}}/></label><button disabled={!track||!artist.trim()||!budget||!Number.isFinite(Number(budget))||Number(budget)<0||Number(budget)>100000} onClick={()=>setDraft(true)}>Preview campaign draft</button>{draft && track && <CampaignPreview artist={artist.trim()} filename={track.name} channel={channel} budget={Number(budget)} />}</section><section><h2>03 / Fan acquisition</h2><p>No campaign data yet.</p><small>Qualified visits, conversions and consent-based fan acquisition will appear after integrations are connected.</small></section></main>
}
createRoot(document.getElementById('root')!).render(<App/>);
