import {encodeWavClip} from './clip';
import VideoStudio from './VideoStudio';
import ViralLab from './ViralLab';
import ReleaseCommandCenter from './ReleaseCommandCenter';
import FirstReleaseGuide from './FirstReleaseGuide';
import CampaignPlan, {type CreativeSelection} from './CampaignPlan';
import TrackProfileEditor, {type TrackCorrections} from './TrackProfile';
import OutreachDiscovery from './OutreachDiscovery';
import type {OutreachKind} from './outreachDirectory';
import ReleaseOutreach from './ReleaseOutreach';
import ReleaseProjectsPanel from './ReleaseProjectsPanel';
import useReleaseWorkspace from './useReleaseWorkspace';
import DemoPack from './DemoPack';
import ReleaseJourney, {PromotionDirection, hashForStep, journeyPath, stepFromHash, type JourneyStep} from './ReleaseJourney';
import React,{useState} from 'react';
import Guide from './Guide';
const guideRoute=(hash:string)=>hash===''||hash==='#'||hash==='#start';
const LabelDesk=React.lazy(()=>import('./LabelDesk'));
const DJDesk=React.lazy(()=>import('./DJDesk'));
const ReplyCenter=React.lazy(()=>import('./ReplyCenter'));
const RadarDesk=React.lazy(()=>import('./RadarDesk'));
const deskRoute=(hash:string)=>/^#(?:label-desk|dj-desk|reply-center|labelradar)(?:$|\?)/.test(hash)?hash:'';
import {createRoot} from 'react-dom/client';
import './style.css';
import './workflow.css';
import './studio-theme.css';
import {analyzeAudio,type AudioReport} from './audio';
import {labelResearchStyle} from './analysisEvidence';
import {classifyMusic,extractGenreExcerpts} from './genreClient';
import type {MusicTags} from './genreInference';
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

const demoLabels = {
  breakWind: {
    name: 'Break Wind Productions',
    catalogue: 'https://breakwindproductions1.bandcamp.com/',
    reference: 'https://www.beatport.com/release/make-the-most-of-everything/6760820',
    fit: 'Bobalino’s “Make the Most of Everything” is a reference point in your catalogue for melodic progressive breakbeat.',
  },
  morphosis: {
    name: 'Morphosis Records',
    catalogue: 'https://linktr.ee/morphosisrecords',
    reference: null,
    fit: 'I thought your catalogue’s focus on progressive house and breaks made this a relevant demo for your team.',
  },
} as const;

type CatalogueLabel = {name: string; source: string; labelId?: string; release: string; year: string; url: string};

type ContactLookup = {sites: {url: string; kind: string}[]; checkedAt: string};

function LabelCatalogue({style, selected, onSelect}: {
  style: string;
  selected: CatalogueLabel | null;
  onSelect: (label: CatalogueLabel) => void;
}) {
  const [query, setQuery] = useState('');
  const [labels, setLabels] = useState<CatalogueLabel[]>([]);
  const [contacts, setContacts] = useState<Record<string, ContactLookup | string>>({});
  const [checking, setChecking] = useState<string | null>(null);

  async function checkContact(id: string) {
    setChecking(id);
    try {
      const response = await fetch('/label-contact?' + new URLSearchParams({id}));
      if (!response.ok) throw new Error(await response.text());
      const contact: ContactLookup = await response.json();
      setContacts(previous => ({...previous, [id]: contact}));
    } catch (error) {
      setContacts(previous => ({...previous, [id]: error instanceof Error ? error.message : 'Contact lookup failed.'}));
    } finally {
      setChecking(null);
    }
  }

  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  async function search() {
    setBusy(true);
    setStatus('Searching the catalogue…');
    setLabels([]);
    try {
      const response = await fetch('/labels?' + new URLSearchParams({style: (query || style).trim()}));
      if (!response.ok) throw new Error(await response.text());
      const matches: CatalogueLabel[] = await response.json();
      setLabels(matches);
      setStatus(matches.length ? '' : 'No releases found under this style in the catalogue. Try a related style.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Catalogue lookup failed.');
    } finally {
      setBusy(false);
    }
  }

  return <div>
    <h4>Find labels in the catalogue</h4>
    <label>Catalogue style<input value={query} placeholder={style || 'e.g. Progressive Breaks'} onChange={event => setQuery(event.target.value)} /></label>
    <button type="button" disabled={busy || !(query || style).trim()} onClick={search}>Search catalogue</button>
    <p role="status">{status}</p>
    {labels.length > 0 && <ul>{labels.map(label => <li key={label.name}>
      <strong>{label.name}</strong> · <a href={label.url} target="_blank" rel="noreferrer">{label.release}{label.year ? ' (' + label.year + ')' : ''}</a>
      {' · ' + label.source + ' · Demo submissions unverified '}
      {label.labelId && <button type="button" disabled={checking !== null} onClick={() => checkContact(label.labelId!)}>
        {checking === label.labelId ? 'Checking…' : 'Find label links'}
      </button>}
      {label.labelId && contacts[label.labelId] && <LabelContact outcome={contacts[label.labelId]} />}
      <button type="button" aria-pressed={selected?.name === label.name && selected?.url === label.url} onClick={() => onSelect(label)}>
        {selected?.name === label.name && selected?.url === label.url ? 'Selected' : 'Use label'}
      </button>
    </li>)}</ul>}
  </div>;
}

function LabelContact({outcome}: {outcome: ContactLookup | string}) {
  if (typeof outcome === 'string') return <p role="status">{outcome}</p>;
  const checked = new Date(outcome.checkedAt).toLocaleDateString();
  return <div role="status">
    {outcome.sites.length ? outcome.sites.map(site => <p key={site.url}>
      <a href={site.url} target="_blank" rel="noreferrer">{site.kind}</a>
    </p>) : <p>No label profiles listed in MusicBrainz.</p>}
    <small>Catalogue links checked {checked}. Demo submissions unverified.</small>
  </div>;
}

function CampaignPreview({ artist, filename, channel, clip, style }: {
  artist: string;
  filename: string;
  channel: keyof typeof campaignPlans;
  clip: Clip | null;
  style: string;
}) {
  const [copyStatus, setCopyStatus] = useState('');
  const [destination, setDestination] = useState<'Label' | 'Playlist' | 'Ad'>('Label');
  const [catalogueLabel, setCatalogueLabel] = useState<CatalogueLabel | null>(null);
  const [labelId, setLabelId] = useState<keyof typeof demoLabels | ''>('');
  const [edits, setEdits] = useState<Record<string, string | undefined>>({});
  const label = catalogueLabel ? {
    name: catalogueLabel.name,
    catalogue: catalogueLabel.url,
    reference: null,
    fit: 'I came across “' + catalogueLabel.release + '” in your catalogue and thought this track might be a fit.',
  } : labelId ? demoLabels[labelId] : null;
  const draftKey = destination === 'Label' ? 'Label:' + (catalogueLabel ? catalogueLabel.name + ':' + catalogueLabel.url : labelId) : destination;
  const [link, setLink] = useState('');
  const draftField = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    if (catalogueLabel && destination === 'Label') {
      draftField.current?.focus();
    }
  }, [catalogueLabel, destination]);
  const plan = campaignPlans[channel];
  const title = filename.replace(/\.[^.]+$/, '').trim().replace(/^.+?\s+[-–—]\s+/, '') || filename;
  const track = '“' + title + '” by ' + artist;
  const genreLead = style ? 'a ' + style + ' track' : 'a new track';
  const teaser = clip ? ' Start with ' + timestamp(clip.start) + '–' + timestamp(clip.end) + ' for a short preview.' : '';
  const listeningLink = link.trim() ? '\n\nListen: ' + link.trim() : '';
  const drafts = {
    Label: (label ? 'Hi ' + label.name + ' team,\n\n' : 'Hi, ') + 'I’d like to share ' + track + ', ' + genreLead + ' for your consideration.' + (label ? ' ' + label.fit : '') + teaser + listeningLink + '\n\nThanks for listening,\n' + artist,
    Playlist: 'Hi, I’m sharing ' + track + ', ' + genreLead + ' that may fit your playlist.' + teaser + listeningLink + '\n\nThanks for considering it.',
    Ad: 'Discover ' + track + (style ? ' · ' + style : '') + '. ' + plan.callToAction + listeningLink,
  };
  const draftText = edits[draftKey] ?? drafts[destination];

  async function copyDraft() {
    try {
      await navigator.clipboard.writeText(draftText);
      setCopyStatus('Draft copied.');
    } catch {
      setCopyStatus('Select the draft text to copy it manually.');
    }
  }

  return (
    <div>
      <h4>Promotion copy</h4>
      <label>Listening link<input type="url" value={link} placeholder="Private stream or release URL" onChange={event => {
        setLink(event.target.value);
        setCopyStatus('');
      }} /></label>
      <label>Draft for<select value={destination} onChange={event => {
        setDestination(event.target.value as typeof destination);
        setCopyStatus('');
      }}>
        <option>Label</option><option>Playlist</option><option>Ad</option>
      </select></label>
      {destination === 'Label' && <>
        {location.origin === 'http://127.0.0.1:8765' && <LabelCatalogue style={style} selected={catalogueLabel} onSelect={match => {
          setCatalogueLabel(match);
          setCopyStatus('');
        }} />}
        <label>Label<select value={catalogueLabel ? 'catalogue' : labelId} onChange={event => {
          setCatalogueLabel(null);
          setLabelId(event.target.value as typeof labelId);
          setCopyStatus('');
        }}>
          <option value="">General label pitch</option>
          {catalogueLabel && <option value="catalogue">{catalogueLabel.name} ({catalogueLabel.source})</option>}
          {Object.entries(demoLabels).map(([id, entry]) => <option key={id} value={id}>{entry.name}</option>)}
        </select></label>
        {label && <p>
          <a href={label.catalogue} target="_blank" rel="noreferrer">{catalogueLabel ? catalogueLabel.source + ' reference release' : 'Official label profile'}</a>
          {label.reference && <> · <a href={label.reference} target="_blank" rel="noreferrer">Reference release</a></>}
        </p>}
      </>}
      {catalogueLabel && destination === 'Label' && <p role="status">Pitch for {catalogueLabel.name}</p>}
      <label>Draft text<textarea ref={draftField} rows={7} style={{width: '100%', boxSizing: 'border-box'}} value={draftText} onChange={event => {
        const value = event.target.value;
        setEdits(previous => ({...previous, [draftKey]: value}));
        setCopyStatus('');
      }} /></label>
      <button type="button" onClick={copyDraft}>Copy draft</button>
      {edits[draftKey] !== undefined && <button type="button" onClick={() => {
        setEdits(previous => ({...previous, [draftKey]: undefined}));
        setCopyStatus('');
      }}>Reset draft</button>}
      <p role="status">{copyStatus}</p>
      <small>Local preview only. Nothing launched or saved.</small>
    </div>
  );
}

// Sample log-spaced frequency bins across the full track using Hann-windowed Goertzel estimates.
async function createSpectrogram(file: File) {
  const context = new AudioContext();
  try {
    const audio = await context.decodeAudioData(await file.arrayBuffer());
    const width = 384;
    const height = 48;
    const size = 4096;
    const bins = Array.from({length: height}, (_, y) => {
      const hz = 40 * (12000 / 40) ** (1 - y / (height - 1));
      return 2 * Math.cos(2 * Math.PI * hz / audio.sampleRate);
    });
    const window = Float32Array.from({length: size}, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (size - 1)));
    const left = audio.getChannelData(0);
    const right = audio.numberOfChannels > 1 ? audio.getChannelData(1) : left;
    const frame = new Float32Array(size);
    const levels = new Float32Array(width * height);
    let peak = -120;
    for (let x = 0; x < width; x++) {
      const start = Math.round((x + 0.5) * audio.length / width) - size / 2;
      for (let i = 0; i < size; i++) frame[i] = ((left[start + i] ?? 0) + (right[start + i] ?? 0)) * 0.5 * window[i];
      for (let y = 0; y < height; y++) {
        const coefficient = bins[y];
        let previous = 0;
        let older = 0;
        for (let i = 0; i < size; i++) {
          const value = frame[i] + coefficient * previous - older;
          older = previous;
          previous = value;
        }
        const power = previous ** 2 + older ** 2 - coefficient * previous * older;
        const level = 10 * Math.log10(Math.max(1e-12, power / size ** 2));
        levels[y * width + x] = level;
        peak = Math.max(peak, level);
      }
    }
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const paint = canvas.getContext('2d');
    if (!paint) return '';
    const image = paint.createImageData(width, height);
    for (let i = 0; i < levels.length; i++) {
      const energy = Math.max(0, Math.min(1, (levels[i] - Math.max(-65, peak - 55)) / 55));
      const peakEnergy = energy ** 4;
      image.data.set([9 + 42 * energy + 184 * peakEnergy, 20 + 175 * energy + 57 * peakEnergy, 40 + 154 * energy + 52 * peakEnergy, 255], i * 4);
    }
    paint.putImageData(image, 0, 0);
    return canvas.toDataURL();
  } finally {
    await context.close();
  }
}

type Clip = AudioReport['profile']['clips'][number];

function timestamp(seconds: number) {
  return Math.floor(seconds / 60) + ':' + (seconds % 60).toFixed(1).padStart(4, '0');
}

function AudioAnalysis({file, onSelection, onAnalysis, corrections, initialReport, initialClip, active}: {
  file: File;
  onSelection: (clip: Clip | null) => void;
  onAnalysis: (report: AudioReport | null) => void;
  corrections: TrackCorrections | null;
  initialReport: AudioReport | null;
  initialClip: Clip | null;
  active: boolean;
}) {
  const [url, setUrl] = useState('');
  const [spectrum, setSpectrum] = useState('');
  const [discogs, setDiscogs] = useState('');
  const localModel = location.origin === 'http://127.0.0.1:8765';
  const [tags, setTags] = useState<MusicTags | null>(initialReport?.musicTags ?? null);
  const [tagStatus, setTagStatus] = useState('');
  const [showSpectrum, setShowSpectrum] = useState(true);
  const [spectrumBusy,setSpectrumBusy]=useState(false);
  const [report, setReport] = useState<AudioReport | null>(initialReport);
  const [readingSavedMetrics, setReadingSavedMetrics] = useState(false);
  const prepared=React.useRef<Float32Array[]|undefined>(undefined);
  const [clip, setClip] = useState<Clip | null>(initialClip);
  const [position, setPosition] = useState(0);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const player = React.useRef<HTMLAudioElement>(null);
  const stopAt = React.useRef<number | null>(null);
  const clipDrag = React.useRef<{original: Clip; pointerX: number; width: number} | null>(null);

  React.useEffect(() => {
    if (!active) player.current?.pause();
  }, [active]);

  React.useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  React.useEffect(() => onSelection(clip), [clip, onSelection]);
  React.useEffect(() => onAnalysis(report), [report, onAnalysis]);

  const savedReportNeedsMetrics = report !== null && report.lufs === undefined;
  React.useEffect(() => {
    if (!active || !savedReportNeedsMetrics || busy || !report?.musicTags) return;
    let current = true;
    setReadingSavedMetrics(true);
    analyzeAudio(file).then(measured => {
      if (current) setReport(previous => previous?.lufs === undefined && previous ? {
        ...previous, lufs: measured.lufs,
        profile: {...previous.profile, key: measured.profile.key, keyMargin: measured.profile.keyMargin},
      } : previous);
    }).catch(() => undefined).finally(() => {
      if (current) setReadingSavedMetrics(false);
    });
    return () => {current = false; setReadingSavedMetrics(false);};
  }, [active, file, savedReportNeedsMetrics, busy, Boolean(report?.musicTags)]);

  const autoStarted = React.useRef(false);
  const running = React.useRef(false);
  const alive = React.useRef(true);
  React.useEffect(()=>{alive.current=true; return ()=>{alive.current=false};},[]);
  React.useEffect(()=>{
    if(active && !autoStarted.current && !running.current){
      autoStarted.current=true;
      if(!report)void run();
      else if(!report.musicTags || report.musicTags.stage==='family' || report.musicTags.stage==='styles' || report.musicTags.style==='Unclear')void run(true);
    }
  },[active]);
  async function run(retryStyle = false) {
    if(running.current)return;
    running.current=true;
    autoStarted.current=true;
    setBusy(true);
    setError('');
    if(!retryStyle)setSpectrum('');
    if(!retryStyle){setTags(null);setDiscogs('');}
    setTagStatus(retryStyle ? 'Preparing genre analysis…' : 'Measuring tempo, key and loudness…');
    if(!retryStyle){setPosition(0);stopAt.current=null;}
    try {
      // Allow the loading state to paint before CPU-heavy local processing.
      await new Promise<void>(resolve=>setTimeout(resolve,0));
      const result = retryStyle && report ? report : await analyzeAudio(file,audio=>{prepared.current=extractGenreExcerpts(audio);});
      if(!alive.current)return;
      if(!retryStyle){
        setReport(result);
        setClip(previous => previous && previous.end <= result.duration ? previous : result.profile.clips[0] ?? null);
        // Do not decode a second full audio buffer alongside the memory-intensive genre model.
      }
      if (localModel) {
        setTagStatus('Identifying your track’s style…');
        try {
          const response = await fetch('/analyze', {method: 'POST', body: file, headers: {'Content-Type': 'application/octet-stream'}});
          const styles = await response.text();
          if (!response.ok) throw new Error(styles);
          setDiscogs(styles);
          setTagStatus('');
        } catch (error) {
          setTagStatus(error instanceof Error ? error.message : 'Local analysis unavailable.');
        }
      } else if (result.rmsDb < -60 || result.duration < 1) {
        setTagStatus('This audio is too quiet or too short to suggest a genre.');
      } else {
        setTagStatus('Identifying genre and mood. The first run downloads the model.');
        try {
          const applyTags=(suggestions:MusicTags)=>{
            if(!alive.current)return;
            setTags(suggestions);
            const detectedStyle=labelResearchStyle(undefined,suggestions.style,suggestions.candidates)||undefined;
            setReport(previous=>previous?{...previous,detectedStyle,musicTags:suggestions}:previous);
          };
          const suggestions = await classifyMusic(file,message=>{if(alive.current)setTagStatus(message);},()=>alive.current,applyTags,prepared.current);
          if(!alive.current)return;
          applyTags(suggestions);
          setTagStatus(suggestions.note??(suggestions.style==='Unclear'?'The model did not identify a reliable style. Confirm the genre manually.':'Genre estimates ready. Confirm the styles before sending demos.'));
        } catch (error) {
          if(!alive.current)return;
          console.error('Artuper genre analysis failed', error);
          const reason=error instanceof Error?error.message:'Unknown model error';
          const unavailable:MusicTags={genre:'Not classified',style:'Unclear',mood:'Not analysed',candidates:[],stage:'complete',note:'Genre model unavailable: '+reason};
          setTags(previous=>previous??unavailable);
          setReport(previous=>previous&&!previous.musicTags?{...previous,musicTags:unavailable}:previous);
          setTagStatus('Genre model unavailable: '+reason+'. Audio measurements are saved. Retry genre analysis or confirm styles manually.');
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read the audio file. Try a WAV or MP3.');
      setTagStatus('');
    } finally {
      running.current=false;
      if(alive.current)setBusy(false);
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
      setError('Could not play the clip. Try using the audio player.');
    });
  }

  async function downloadClip() {
    if (!clip) return;
    setExporting(true);
    setError('');
    try {
      const context = new AudioContext();
      let wav: ArrayBuffer;
      try {
        const audio = await context.decodeAudioData(await file.arrayBuffer());
        wav = encodeWavClip(audio, clip.start, clip.end);
      } finally {
        await context.close();
      }
      const link = document.createElement('a');
      const downloadUrl = URL.createObjectURL(new Blob([wav], {type: 'audio/wav'}));
      link.href = downloadUrl;
      const title = file.name.replace(/\.[^.]+$/, '');
      link.download = title + ' - teaser ' + clip.start.toFixed(1) + '-' + clip.end.toFixed(1) + 's.wav';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 30000);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not save the clip.');
    } finally {
      setExporting(false);
    }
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
  const tempoText = corrections?.bpm != null ? corrections.bpm + ' BPM (confirmed)' : tempo === null ? 'Uncertain' : tempo + ' BPM (estimated)';
  const keyText = report?.profile.key
    ? report.profile.key + ' · check major/minor'
    : 'Undetermined';
  const lufsText = typeof report?.lufs === 'number' ? report.lufs.toFixed(1) + ' LUFS'
    : readingSavedMetrics ? 'Measuring…' : savedReportNeedsMetrics ? 'Run analysis again' : 'Unavailable';

  return (
    <div>
      <button className={report ? undefined : 'workspace-button-primary'} disabled={busy || readingSavedMetrics} onClick={()=>void run()}>
        {busy ? 'Analysing track…' : report ? 'Run analysis again' : 'Analyse track'}
      </button>
      {error && <p role="alert">{error}</p>}
      {!report&&tagStatus && <p role="status">{tagStatus}</p>}
      {report && <div>
        <dl className="workflow-summary" aria-label="Track measurements">
          <div className="workflow-stat"><dt>Tempo</dt><dd>{tempoText}</dd></div>
          <div className="workflow-stat"><dt>Estimated key</dt><dd>{keyText}</dd></div>
          <div className="workflow-stat"><dt>Integrated loudness</dt><dd>{lufsText}</dd></div>
        </dl>
        {!corrections?.bpm && report.tempoCandidates && report.tempoCandidates.length>1 && <p className="outreach-method">
          {report.tempoAmbiguous ? 'Half/double-time interpretation may be ambiguous. ' : 'Other supported tempo estimates: '}
          {report.tempoCandidates.slice(1).map(c=>c.bpm+' BPM').join(' · ')}. Confirm the tempo if you know it.
        </p>}
        <section className="studio-item-card" aria-label="Genre analysis results">
          <h3>Genre &amp; subgenres</h3>
          <dl>
            {corrections?.style && <><dt>Artist-confirmed style</dt><dd>{corrections.style}</dd></>}
            {localModel ? <><dt>Styles suggested by Discogs‑EffNet</dt><dd><pre style={{whiteSpace:'pre-wrap'}}>{discogs || (busy?'Analysing…':'Not classified yet')}</pre></dd></> : <>
              <dt>Main genre</dt><dd>{tags?.genre??(busy?'Analysing…':'Not classified yet')}</dd>
              <dt>Suggested style(s)</dt><dd>{labelResearchStyle(undefined,tags?.style,tags?.candidates)|| (busy?'Analysing…':'No reliable suggestion yet')}</dd>
              {!!tags?.candidates?.length&&<><dt>Other candidates</dt><dd>{tags.candidates.map(item=><div key={item.label}>{item.label} · top result in {item.votes}/{item.excerpts} excerpts</div>)}</dd></>}
              <dt>Mood</dt><dd>{tags?.mood??(busy?'Analysing…':'Not analysed')}</dd>
            </>}
          </dl>
          {tags?.note&&<p role="status">{tags.note}</p>}
          {tagStatus&&<small role="status">{tagStatus}</small>}
          {!localModel&&<p><small>Audio model suggestions can include multiple styles; not calibrated probabilities. Review and confirm the genre for label matching.</small></p>}
          {!localModel&&!busy&&<button type="button" className="workspace-button-secondary" onClick={()=>void run(true)}>{tags?.candidates?.length?'Recheck genre only':'Run / retry genre analysis'}</button>}
        </section>
        <h3>Preview the suggested clips</h3>
        <p>Choose a clip near a memorable moment, such as a bass entry or drop. Drag the selection to move it, or use the sliders to set its start and end.</p>
        {spectrum ? <button type="button" onClick={()=>setShowSpectrum(!showSpectrum)}>{showSpectrum?'Show waveform':'Show spectrogram'}</button> : <button type="button" disabled={busy||spectrumBusy} onClick={async()=>{setSpectrumBusy(true);try{const image=await createSpectrogram(file);if(alive.current)setSpectrum(image);}catch(e){if(alive.current)setError('Could not generate spectrogram. The waveform remains available.');}finally{if(alive.current)setSpectrumBusy(false);}}}>{spectrumBusy?'Generating spectrogram…':'Generate spectrogram'}</button>}
        {spectrum && showSpectrum && <small>Brighter areas show stronger frequencies. Click the plot to jump to that point in the track.</small>}
        <svg className="studio-waveform" viewBox="0 0 384 80" width="100%" role="img" aria-label={spectrum && showSpectrum ? 'Spectrogram with clip selection and playback position' : 'Waveform with clip selection and playback position'} onClick={event => {
          const bounds = event.currentTarget.getBoundingClientRect();
          seek(duration * Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)));
        }}>
          {spectrum && showSpectrum && <image href={spectrum} width="384" height="80" preserveAspectRatio="none" />}
          {(!spectrum || !showSpectrum) && report.waveform.map((value, i) => <rect key={i} x={i * 4} y={40 - Math.min(39, value * 39)} width="3" height={Math.max(1, Math.min(78, value * 78))} fill="var(--studio-accent)" fillOpacity=".76" />)}
          {report.profile.clips.map(candidate => <rect key={candidate.start} x={x(candidate.start)} y="2" width={x(candidate.end - candidate.start)} height="76" fill="none" stroke="var(--studio-muted)" strokeDasharray="2 3" pointerEvents="none" />)}
          {clip && <rect x={x(clip.start)} y="2" width={x(clip.end - clip.start)} height="76" fill="var(--studio-accent)" fillOpacity=".18" stroke="var(--studio-accent)" strokeWidth="1.5"
            style={{cursor: 'grab', touchAction: 'none'}}
            onClick={event => event.stopPropagation()}
            onPointerDown={event => {
              if (event.button !== 0) return;
              const svg = event.currentTarget.ownerSVGElement;
              const width = svg?.getBoundingClientRect().width ?? 0;
              if (!width) return;
              clipDrag.current = {original: clip, pointerX: event.clientX, width};
              event.currentTarget.setPointerCapture(event.pointerId);
              player.current?.pause();
              stopAt.current = null;
            }}
            onPointerMove={event => {
              const drag = clipDrag.current;
              if (!drag || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
              const length = drag.original.end - drag.original.start;
              const offset = (event.clientX - drag.pointerX) * duration / drag.width;
              const start = Math.max(0, Math.min(duration - length, drag.original.start + offset));
              setClip({...drag.original, start, end: start + length});
            }}
            onPointerUp={event => {
              if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
              clipDrag.current = null;
              seek(clip.start);
            }}
            onLostPointerCapture={() => {clipDrag.current = null;}}
          />}
          {clip && [clip.start, clip.end].map((time, index) => <line key={index} x1={x(time)} x2={x(time)} y1="0" y2="80" stroke="var(--studio-accent)" strokeWidth="2" pointerEvents="none" />)}
          <line x1={x(position)} x2={x(position)} y1="0" y2="80" stroke="white" strokeWidth="2" pointerEvents="none" />
        </svg>
        <div style={{display: 'flex', justifyContent: 'space-between'}}><small>0:00</small><small>{timestamp(duration / 2)}</small><small>{timestamp(duration)}</small></div>
        <audio ref={player} src={url} controls onTimeUpdate={updatePosition} />
        <div className="workflow-clip-options" aria-label="Suggested clips">{report.profile.clips.map(candidate => <button key={candidate.start}
          aria-pressed={candidate.start === clip?.start && candidate.end === clip?.end} onClick={() => {
          setClip(candidate);
          player.current?.pause();
          seek(candidate.start);
        }}>{timestamp(candidate.start)}–{timestamp(candidate.end)}</button>)}</div>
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
          <button type="button" disabled={exporting} onClick={downloadClip}>{exporting ? 'Preparing WAV…' : 'Download selected clip (WAV)'}</button>
        </div>}
        <details>
          <summary>Analysis details</summary>
          <dl>
            <dt>Duration</dt><dd>{timestamp(duration)}</dd>
            <dt>Beat correlation</dt><dd>{Math.round(report.confidence * 100)}%</dd>
            <dt>Average and peak levels</dt><dd>{report.rmsDb.toFixed(1)} / {report.peakDb.toFixed(1)} dBFS</dd>
            <dt>Level variation</dt><dd>{report.dynamicRange.toFixed(1)} dB</dd>
            <dt>Approximate frequency balance</dt><dd>{['Low', 'Mid', 'High'].map((name, i) => <div key={name}>{name} · {report.bands[i].toFixed(0)}%</div>)}</dd>
            <dt>Audio file</dt><dd>{report.sampleRate} Hz · {report.channels} channels</dd>
          </dl>
        </details>
      </div>}
    </div>
  );
}

function savedAudio(mode: 'readonly' | 'readwrite', file?: File | null): Promise<File | null> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('artuper-local-audio', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('files');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction('files', mode);
      const files = transaction.objectStore('files');
      if (mode === 'readonly') {
        const request = files.get('last');
        transaction.oncomplete = () => {
          db.close();
          resolve(request.result instanceof File ? request.result : null);
        };
      } else {
        if (file) files.put(file, 'last');
        else files.delete('last');
        transaction.oncomplete = () => {
          db.close();
          resolve(null);
        };
      }
      transaction.onabort = () => {
        db.close();
        reject(transaction.error);
      };
    };
  });
}

function RememberAudio({track, allowRemember}: {track: File | null; allowRemember: boolean}) {
  const [saved, setSaved] = useState<File | null>(null);
  const [busy, setBusy] = useState(true);
  const [status, setStatus] = useState('');
  React.useEffect(() => {
    let active = true;
    savedAudio('readonly').then(file => {
      if (!active || !file) return;
      setSaved(file);
    }).catch(() => {
      if (active) setStatus('Could not restore the remembered audio file.');
    }).finally(() => {
      if (active) setBusy(false);
    });
    return () => { active = false; };
  }, []);

  async function save(file: File | null) {
    setBusy(true);
    try {
      await savedAudio('readwrite', file);
      setSaved(file);
      setStatus(file ? 'Audio file remembered in this browser.' : 'Remembered audio file removed.');
    } catch {
      setStatus('Could not update browser storage.');
    } finally {
      setBusy(false);
    }
  }

  return <>
    {allowRemember && track && track !== saved && <button type="button" disabled={busy} onClick={() => void save(track)}>Remember this audio file</button>}
    {saved && <button type="button" disabled={busy} onClick={() => void save(null)}>Remove remembered copy</button>}
    {status && <small role="status">{status}</small>}
  </>;
}

const restoreRememberedAudio = () => savedAudio('readonly');

function App() {
  const {workspace, projects, dirty, busy, status, updateSettings, setTitle, selectTrack, save, open, startNew} = useReleaseWorkspace(restoreRememberedAudio);
  const {file: track, project, title, settings, revision} = workspace;
  const {artist, budget, channel, clip: selectedClip, draft, releaseDate, campaign, direction} = settings;
  const analysis = settings.analysis ?? null;
  const [profile, setProfile] = useState<{revision: number; value: TrackCorrections | null} | null>(null);
  const [videoPlan, setVideoPlan] = useState<{revision: number; value: CreativeSelection} | null>(null);
  const [requestedStep, setRequestedStep] = useState(() => stepFromHash(location.hash));
  const [demoMode,setDemoMode]=useState(location.hash==='#demo-pack');
  const [guideMode,setGuideMode]=useState(guideRoute(location.hash));
  const [deskHash,setDeskHash]=useState(deskRoute(location.hash));
  const [guestCategory, setGuestCategory] = useState<OutreachKind>('Label');
  const [showProfileEditor, setShowProfileEditor] = useState(location.hash === '#confirmed-track-profile');
  const step = track || requestedStep === 'outreach' ? requestedStep : 'project';
  const path = journeyPath(direction, step);
  const corrections = profile?.revision === revision ? profile.value : null;
  const creative = videoPlan?.revision === revision ? videoPlan.value : null;
  const onProfile = React.useCallback((value: TrackCorrections | null) => setProfile({revision, value}), [revision]);
  const onSelection = React.useCallback((clip: Clip | null) => updateSettings({clip}), [updateSettings]);
  const onAnalysis = React.useCallback((report: AudioReport | null) => updateSettings({analysis: report}), [updateSettings]);
  const campaignBudget = Number(budget);
  const canDraft = Boolean(track && artist.trim() && budget !== '' && Number.isFinite(campaignBudget) && campaignBudget >= 0 && campaignBudget <= 100000);
  const tempo = corrections?.bpm ?? analysis?.bpm;
  const researchStyle=labelResearchStyle(corrections?.style,analysis?.detectedStyle,analysis?.musicTags?.candidates);
  const clipTime = selectedClip ? timestamp(selectedClip.start) + '–' + timestamp(selectedClip.end) : '';

  React.useEffect(() => {
    function restoreStep() {
      const hash = location.hash;
      setGuideMode(guideRoute(hash));
      setDemoMode(hash==='#demo-pack');
      setDeskHash(deskRoute(hash));
      if(deskRoute(hash))window.scrollTo(0,0);
      if (hash === '#confirmed-track-profile') setShowProfileEditor(true);
      setRequestedStep(stepFromHash(hash));
    }
    window.addEventListener('hashchange', restoreStep);
    window.addEventListener('popstate', restoreStep);
    return () => {
      window.removeEventListener('hashchange', restoreStep);
      window.removeEventListener('popstate', restoreStep);
    };
  }, []);

  function go(destination: JourneyStep) {
    if (busy || (destination !== 'project' && destination !== 'outreach' && !track)) return;
    const hash = hashForStep(destination);
    if (location.hash !== hash) history.pushState(null, '', hash);
    setRequestedStep(destination);
    setDemoMode(false);
    setDeskHash('');
  }

  function loadCreative(selection: CreativeSelection) {
    setVideoPlan({revision, value: selection});
    go('video');
  }

  function showEditor() {
    setShowProfileEditor(true);
    go('track');
  }

  const trackSummary = (clipTime || tempo || researchStyle) && <dl className="workflow-summary">
    {researchStyle && <div className="workflow-stat"><dt>{corrections?.style?'Confirmed style':'Tentative style'}</dt><dd>{researchStyle}</dd></div>}
    {tempo && <div className="workflow-stat"><dt>Tempo</dt><dd>{tempo} BPM</dd></div>}
    {clipTime && <div className="workflow-stat"><dt>Clip</dt><dd>{clipTime}</dd></div>}
  </dl>;

  return <>{guideMode?<Guide classify={classifyMusic}/>:<nav className="tools-bar"><a href="#start">Back to the guide</a></nav>}<div hidden={guideMode||demoMode||!!deskHash}><ReleaseJourney step={step} path={path} hasTrack={track !== null} hasClip={selectedClip !== null}
    busy={busy} title={title} completed={{project: project !== null, track: selectedClip !== null, direction: Boolean(direction), campaign: draft && canDraft}}
    onStep={go} demoAction={<><a className="workspace-button-primary" href="#label-desk">Label Desk</a><a className="workspace-button-secondary" href="#dj-desk">DJ Desk</a><a className="workspace-button-secondary" href="#reply-center">Reply Center</a><a className="workspace-button-secondary" href="#labelradar">LabelRadar Desk</a><button type="button" className="workspace-button-secondary" onClick={()=>{history.pushState(null,'','#demo-pack');setDemoMode(true);window.scrollTo(0,0)}}>Demo Pack (3 tracks)</button></>} saveAction={track && step !== 'project' && <>
      <button type="button" className="workspace-button-secondary" disabled={!dirty || busy} onClick={() => void save()}>{dirty ? 'Save release' : 'Release saved'}</button>
      {status && <small role="status">{status}</small>}
    </>}>
    <div className="workflow-page" hidden={step !== 'project'}>
      <section aria-label="Audio file and artist">
        <h2>Audio file and artist</h2>
        <label>Artist<input value={artist} onChange={event => updateSettings({artist: event.target.value})} placeholder="Artist name"/></label>
        {project ? <p>This project already has an audio file. Start a new project for another track.</p>
          : <label>Track (WAV or MP3)<input key={revision} type="file" accept="audio/*,.wav,.mp3,.flac" disabled={busy}
            onChange={event => {
              setRequestedStep('project');
              if (location.hash !== hashForStep('project')) history.replaceState(null, '', hashForStep('project'));
              selectTrack(event.target.files?.[0] ?? null);
            }}/></label>}
        {track && <p><strong>{track.name}</strong> · {(track.size / 1048576).toFixed(1)} MB</p>}
        <small>Your audio is processed on this device.</small>
        <details><summary>Remembered audio file</summary>
          <p>Save the release below to keep the audio together with your project settings.</p>
          <RememberAudio track={track} allowRemember={!project}/>
        </details>
      </section>
      <nav className="start-exits" aria-label="What do you want to do?">
        <a className="studio-item-card" href="#demo-pack"><h2>Find labels</h2><p>Add three tracks, confirm their styles and get a shortlist.</p></a>
        <a className="studio-item-card" href="#dj-desk"><h2>Reach DJs</h2><p>Find DJs who play your sound and track promo messages.</p></a>
        <button type="button" className="studio-item-card" disabled={!track || busy} onClick={() => go('track')}><h2>Promote this track</h2><p>{track ? 'Pick the best clip, then plan video and ads.' : 'Add a track above first.'}</p></button>
      </nav>
      <ReleaseProjectsPanel projects={projects} activeId={project?.id ?? null} name={title} setName={setTitle}
        releaseDate={releaseDate} setReleaseDate={value => updateSettings({releaseDate: value})}
        hasTrack={track !== null} dirty={dirty} busy={busy} status={status}
        onSave={() => void save()} onOpen={id => void open(id)} onNew={startNew}/>
      <details className="start-more"><summary>Guide, release checklist and Viral Lab</summary>
        <FirstReleaseGuide hasTrack={track !== null} onNavigate={go}/>
        <ReleaseCommandCenter hasTrack={track !== null} artist={artist} title={title} hasAnalysis={analysis !== null}/>
        <ViralLab title={title} artist={artist} style=""/>
      </details>
    </div>

    <div className="workflow-page" hidden={step !== 'track'}>
      {track && <>
        <AudioAnalysis key={'analysis-' + revision} file={track} onSelection={onSelection} onAnalysis={onAnalysis}
          initialReport={analysis} initialClip={selectedClip} corrections={corrections} active={step === 'track' && !demoMode}/>
        <details open={showProfileEditor} onToggle={event => setShowProfileEditor(event.currentTarget.open)}>
          <summary>Check or edit genre and BPM</summary>
          <TrackProfileEditor key={'profile-' + revision} file={track} onChange={onProfile} suggestedStyle={researchStyle} suggestedTempos={analysis?.tempoCandidates?.map(c=>c.bpm) ?? (analysis?.bpm ? [analysis.bpm] : [])}/>
        </details>
        <ViralLab title={title || track.name} artist={artist} style={corrections?.style ?? researchStyle}/>
      </>}
    </div>

    <div className="workflow-page" hidden={step !== 'direction'}>
      {trackSummary}
      <PromotionDirection value={direction} onChange={value => updateSettings({direction: value})}/>
    </div>

    <div className="workflow-page" hidden={step !== 'outreach'}>
      <section className="studio-item-card"><h2>Music outreach</h2><div className="workspace-inline-actions"><a className="workspace-button-primary" href="#label-desk">Label Desk</a><a className="workspace-button-secondary" href="#dj-desk">DJ Desk</a><a className="workspace-button-secondary" href="#reply-center">Reply Center</a><a className="workspace-button-secondary" href="#labelradar">LabelRadar Desk</a></div></section>
      {track && <>
        {trackSummary}
        {!researchStyle&&<p>Genre analysis has not produced a usable style. <button type="button" onClick={()=>go('track')}>Open genre analysis / retry</button> or <button type="button" onClick={showEditor}>enter your known styles</button>.</p>}
        {!corrections?.style && researchStyle && <p>Review the tentative style above and <button type="button" onClick={showEditor}>confirm the track’s genre</button> before sending.</p>}
        <ReleaseOutreach key={'outreach-' + revision} file={track} artist={artist} style={corrections?.style} researchStyle={researchStyle} clip={selectedClip}/>
      </>}
      {!track && step === 'outreach' && <section className="release-outreach" aria-labelledby="outreach">
        <h2 id="outreach">Browse demo and promo contacts</h2>
        <p><a className="workspace-button-primary" href="#label-desk">Open Label Desk — research &amp; personalised pitches</a></p>
        <p><button type="button" className="workspace-button-secondary" onClick={() => go('project')}>Open a release</button> to save contacts and prepare pitches.</p>
        <OutreachDiscovery kind={guestCategory} onKind={setGuestCategory} style="" ready={false} hasContact={() => false} onAdd={() => {}}/>
      </section>}
    </div>

    <div className="workflow-page" hidden={step !== 'campaign'}>
      <section aria-label="Ad settings">
        <h2>Where will your ad run?</h2>
        <label>Channel<select value={channel} onChange={event => updateSettings({channel: event.target.value as typeof channel})}>
          <option value="Meta">Instagram Reels / Stories (Meta)</option><option value="YouTube">YouTube Shorts</option>
        </select></label>
        <label>Total budget (PLN)<input type="number" min="0" max="100000" value={budget} onChange={event => updateSettings({budget: event.target.value})}/></label>
        <small>Set a budget of PLN 0 if you’re just preparing materials.</small>
        {track && !artist.trim() && <p>Before you continue, <button type="button" onClick={() => go('project')}>add the artist’s name to the project</button>.</p>}
        {!(draft && canDraft) && <div><button type="button" className="workspace-button-primary" disabled={!canDraft} onClick={() => updateSettings({draft: true})}>Build campaign plan</button></div>}
        {draft && canDraft && track && <>
          <CampaignPlan key={'campaign-' + revision} artist={artist.trim()} filename={track.name} channel={channel} budget={campaignBudget} clip={selectedClip}
            style={corrections?.style} bpm={tempo} bpmConfirmed={corrections?.bpm != null}
            settings={campaign} onSettingsChange={next => updateSettings({campaign: next})} onSelectCreative={loadCreative}/>
          {location.origin === 'http://127.0.0.1:8765' && <details><summary>Draft pitches and ads</summary>
            <CampaignPreview key={'pitch-' + revision} artist={artist.trim()} filename={track.name} channel={channel} clip={selectedClip} style={corrections?.style ?? ''}/>
          </details>}
        </>}
      </section>
    </div>

    <div className="workflow-page" hidden={step !== 'video'}>
      {track && <ViralLab title={title || track.name} artist={artist} style={corrections?.style ?? researchStyle}/>} 
      {track && <VideoStudio key={'video-' + revision} file={track} artist={artist} selected={selectedClip}
        analysis={analysis} confirmedBpm={corrections?.bpm} creative={creative} active={step === 'video'}/>}
    </div>

    <div className="workflow-page" hidden={step !== 'review'}>
      {trackSummary}
      <dl className="workflow-review-rows">
        <div><dt>Release</dt><dd>{title || track?.name || 'Untitled'}</dd></div>
        <div><dt>Release date</dt><dd>{releaseDate ? <time dateTime={releaseDate}>{new Intl.DateTimeFormat('en-GB', {dateStyle: 'medium', timeZone: 'UTC'}).format(new Date(releaseDate + 'T12:00:00Z'))}</time> : 'TBD'}</dd></div>
        <div><dt>Project</dt><dd>{dirty ? 'Unsaved changes' : project ? 'Saved in this browser' : 'Not yet saved'}</dd></div>
        {path.includes('campaign') && <div><dt>Campaign plan</dt><dd>{draft && canDraft ? 'Draft ready' : 'To prepare'}</dd></div>}
      </dl>
      <div className="workspace-inline-actions">
        {path.includes('outreach') && <button type="button" onClick={() => go('outreach')}>Back to submission shortlist</button>}
        {path.includes('video') && <button type="button" onClick={() => go('video')}>Open Video Studio</button>}
      </div>
    </div>
  </ReleaseJourney></div><div hidden={!demoMode}><DemoPack active={demoMode} classify={classifyMusic} onBack={()=>{go('project');window.scrollTo(0,0)}}/></div>{deskHash&&<React.Suspense fallback={<main className="workspace"><p role="status">Loading Label Desk…</p></main>}>{deskHash.startsWith('#labelradar')?<RadarDesk/>:deskHash.startsWith('#dj-desk')?<DJDesk/>:deskHash.startsWith('#reply-center')?<ReplyCenter/>:<LabelDesk initialLabel={new URLSearchParams(deskHash.split('?')[1]??'').get('label')??''} onBack={()=>{go('outreach');window.scrollTo(0,0)}}/>}</React.Suspense>}</>;
}
createRoot(document.getElementById('root')!).render(<App/>);
