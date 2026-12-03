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

type Clip = AudioReport['profile']['clips'][number];

function timestamp(seconds: number) {
  return Math.floor(seconds / 60) + ':' + (seconds % 60).toFixed(1).padStart(4, '0');
}

function AudioAnalysis({file}: {file: File}) {
  const [url, setUrl] = useState('');
  const [report, setReport] = useState<AudioReport | null>(null);
  const [clip, setClip] = useState<Clip | null>(null);
  const [position, setPosition] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const player = React.useRef<HTMLAudioElement>(null);
  const stopAt = React.useRef<number | null>(null);

  React.useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  async function run() {
    setBusy(true);
    setError('');
    setReport(null);
    setClip(null);
    setPosition(0);
    stopAt.current = null;
    try {
      const result = await analyzeAudio(file);
      setReport(result);
      setClip(result.profile.clips[0] ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to decode audio. Try WAV or MP3.');
    } finally {
      setBusy(false);
    }
  }

  function seek(time: number) {
    const audio = player.current;
    if (!audio) return;
    stopAt.current = null;
    audio.currentTime = time;
    setPosition(time);
  }

  function playClip() {
    const audio = player.current;
    if (!audio || !clip) return;
    seek(clip.start);
    stopAt.current = clip.end;
    void audio.play().catch(() => {
      stopAt.current = null;
      setError('Could not play the clip. Try the audio controls.');
    });
  }

  function updatePosition(event: React.SyntheticEvent<HTMLAudioElement>) {
    const audio = event.currentTarget;
    const end = stopAt.current;
    if (end !== null && audio.currentTime >= end) {
      audio.pause();
      seek(end);
    }
    setPosition(audio.currentTime);
  }

  const duration = report?.duration ?? 0;
  const x = (seconds: number) => duration > 0 ? 384 * seconds / duration : 0;
  // Suppress weak rhythm estimates until the detector is validated against known tempos.
  const tempo = report && report.confidence >= 0.25 ? report.bpm : null;

  return (
    <div>
      <button disabled={busy} onClick={run}>{busy ? 'Analyzing audio…' : 'Analyze track'}</button>
      {error && <p role="alert">{error}</p>}
      {report && <div>
        <h3>Choose a promotional clip</h3>
        <p>These suggestions highlight energetic sections. Adjust the clip around the musical change you want listeners to hear.</p>
        <svg viewBox="0 0 384 80" width="100%" role="img" aria-label="Audio waveform with clip regions and playback position">
          {report.waveform.map((value, i) => <rect key={i} x={i * 4} y={40 - Math.min(39, value * 39)} width="3" height={Math.max(1, Math.min(78, value * 78))} fill="#c5f56b" />)}
          {report.profile.clips.map(candidate => <rect key={candidate.start} x={x(candidate.start)} y="2" width={x(candidate.end - candidate.start)} height="76" fill="none" stroke="#c5f56b" strokeDasharray="2 3" />)}
          {clip && <rect x={x(clip.start)} y="2" width={x(clip.end - clip.start)} height="76" fill="#80adff" fillOpacity=".23" stroke="#80adff" strokeWidth="2" />}
          {clip && [clip.start, clip.end].map((time, index) => <line key={index} x1={x(time)} x2={x(time)} y1="0" y2="80" stroke="#80adff" strokeWidth="3" />)}
          <line x1={x(position)} x2={x(position)} y1="0" y2="80" stroke="white" strokeWidth="2" />
        </svg>
        <audio ref={player} src={url} controls onTimeUpdate={updatePosition} />
        {report.profile.clips.map(candidate => <button key={candidate.start} onClick={() => {
          setClip(candidate);
          player.current?.pause();
          seek(candidate.start);
        }}>{timestamp(candidate.start)}–{timestamp(candidate.end)}</button>)}
        {clip && <div>
          <label>Start · {timestamp(clip.start)}<input type="range" min={0} max={clip.end - 0.5} step="any" value={clip.start} onChange={event => {
            const time = Number(event.target.value);
            setClip({...clip, start: time});
            player.current?.pause();
            seek(time);
          }} /></label>
          <label>End · {timestamp(clip.end)}<input type="range" min={clip.start + 0.5} max={duration} step="any" value={clip.end} onChange={event => {
            setClip({...clip, end: Number(event.target.value)});
            player.current?.pause();
            stopAt.current = null;
          }} /></label>
          <button onClick={playClip}>Play selected clip</button>
        </div>}
        <h3>Music profile</h3>
        <dl>
          <dt>Tempo</dt><dd>{tempo === null ? 'Uncertain' : tempo + ' BPM (estimated)'}</dd>
          <dt>Genre and mood</dt><dd>Automatic detection unavailable</dd>
          <dt>Similar artists</dt><dd>Reference matching unavailable</dd>
        </dl>
        <details>
          <summary>Technical details</summary>
          <dl>
            <dt>Duration</dt><dd>{timestamp(duration)}</dd>
            <dt>Estimated key</dt><dd>{report.profile.key ?? 'Uncertain'}</dd>
            <dt>Rhythmic correlation</dt><dd>{Math.round(report.confidence * 100)}%</dd>
            <dt>RMS level / sample peak</dt><dd>{report.rmsDb.toFixed(1)} / {report.peakDb.toFixed(1)} dBFS</dd>
            <dt>Level variation</dt><dd>{report.dynamicRange.toFixed(1)} dB</dd>
            <dt>Approximate spectral balance</dt><dd>{['Low', 'Mid', 'High'].map((name, i) => <div key={name}>{name} · {report.bands[i].toFixed(0)}%</div>)}</dd>
            <dt>Decoded audio</dt><dd>{report.sampleRate} Hz · {report.channels} channels</dd>
          </dl>
        </details>
      </div>}
    </div>
  );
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
