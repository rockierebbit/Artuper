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
      image.data.set([12 + 224 * energy ** 2, 15 + 210 * energy, 29 + 133 * Math.sqrt(energy), 255], i * 4);
    }
    paint.putImageData(image, 0, 0);
    return canvas.toDataURL();
  } finally {
    await context.close();
  }
}

const subgenres: Record<string, string[]> = {
  breakbeat: ['progressive breaks', 'nu skool breaks', 'electro breaks'],
  techno: ['melodic techno', 'peak-time techno', 'hypnotic techno', 'industrial techno', 'hard techno', 'minimal techno', 'dub techno', 'acid techno', 'Detroit techno'],
  trance: ['progressive trance', 'uplifting trance', 'psytrance', 'tech trance', 'hard trance', 'vocal trance'],
  house: ['deep house', 'progressive house', 'tech house', 'acid house', 'afro house', 'organic house', 'melodic house'],
  'drum and bass': ['liquid drum and bass', 'neurofunk', 'jungle', 'jump-up drum and bass'],
  ambient: ['dark ambient', 'drone ambient', 'ambient techno'],
  dubstep: ['deep dubstep', 'melodic dubstep', 'brostep'],
  electropop: ['synthpop', 'dance pop', 'synthwave'],
};

type MusicTags = {genre: string; mood: string; style: string};
type AudioClassifier = (samples: Float32Array, labels: string[], options: {hypothesis_template: string}) => Promise<{label: string; score: number}[]>;
let classifier: Promise<AudioClassifier> | undefined;

async function classifyMusic(file: File): Promise<MusicTags> {
  const context = new OfflineAudioContext(1, 1, 48000);
  const audio = await context.decodeAudioData(await file.arrayBuffer());
  const length = Math.min(audio.length, 48000 * 10);
  // Use three representative excerpts rather than letting an intro determine the profile.
  const starts = [...new Set([0.25, 0.5, 0.75].map(fraction => Math.round((audio.length - length) * fraction)))];
  const channels = Array.from({length: audio.numberOfChannels}, (_, i) => audio.getChannelData(i));
  if (!classifier) {
    const moduleUrl = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.0.0';
    classifier = import(/* @vite-ignore */ moduleUrl).then(({pipeline}) => pipeline('zero-shot-audio-classification', 'Xenova/clap-htsat-unfused', {device: 'wasm', dtype: 'q8', revision: 'c28f2883575e590e04d3146ff0713c2448d691ba'})).catch(error => {
      classifier = undefined;
      throw error;
    });
  }
  const predict = await classifier;
  const genres = ['techno', 'house', 'trance', 'breakbeat', 'drum and bass', 'ambient', 'dubstep', 'electropop', 'hip hop', 'pop', 'rock', 'metal', 'jazz', 'classical', 'folk', 'reggae', 'R&B', 'other music'];
  const moods = ['energetic', 'euphoric', 'dark', 'dreamy', 'calm', 'melancholic', 'tense', 'playful', 'uplifting', 'neutral'];
  const scores = new Map<string, number>();
  const options = {hypothesis_template: 'A music track with a {} sound.'};
  const excerpts: Float32Array[] = [];
  for (const start of starts) {
    const samples = new Float32Array(length);
    for (const channel of channels) {
      for (let i = 0; i < length; i++) samples[i] += channel[start + i] / channels.length;
    }
    excerpts.push(samples);
    for (const {score, label} of await predict(samples, [...genres, ...moods], options)) {
      scores.set(label, (scores.get(label) ?? 0) + score);
    }
  }
  function suggest(labels: string[], fallback: string, showAlternatives = false) {
    const ranked = labels.map(label => ({label, score: scores.get(label) ?? 0})).sort((a, b) => b.score - a.score);
    const [first, second] = ranked;
    if (first.score <= 0) return 'Unclear';
    if (showAlternatives && (first.label === fallback || second.label === fallback || first.score < second.score * 1.2)) {
      const alternatives = ranked.filter(item => item.label !== fallback && item.score > 0).slice(0, 2);
      if (!alternatives.length) return 'Unclear';
      return alternatives.map(item => item.label).join(' / ') + ' (tentative)';
    }
    if (first.label === fallback) return 'Unclear';
    if (first.score < second.score * 1.2) return second.label === fallback ? 'Unclear' : first.label + ' / ' + second.label;
    return first.label;
  }
  const genre = suggest(genres, 'other music', true);
  const mood = suggest(moods, 'neutral');
  const families = genre.replace(' (tentative)', '').split(' / ');
  // House, techno and trance often share rhythmic and production features.
  const clubFamilies = ['house', 'techno', 'trance', 'breakbeat'];
  const comparisonFamilies = families.some(family => clubFamilies.includes(family))
    ? [...new Set([...families, ...clubFamilies])]
    : families;
  const candidates = [...new Set(comparisonFamilies.flatMap(family => subgenres[family] ?? []))];
  let style = 'No supported subgenre match';
  if (candidates.length) {
    const labels = [...candidates, ...comparisonFamilies];
    const totals = new Map<string, number>();
    const votes = new Map<string, number>();
    for (const samples of excerpts) {
      const ranked = await predict(samples, labels, {hypothesis_template: 'A music track in the style of {}.'});
      if (ranked[0]) votes.set(ranked[0].label, (votes.get(ranked[0].label) ?? 0) + 1);
      for (const {label, score} of ranked) totals.set(label, (totals.get(label) ?? 0) + score);
    }
    const score = (label: string) => totals.get(label) ?? 0;
    const [first, second] = candidates.filter(label => score(label) > 0).sort((a, b) => score(b) - score(a));
    if (first) {
      const alternative = second && score(first) < 1.2 * score(second) ? ' / ' + second : '';
      const broadMatch = comparisonFamilies.some(family => score(family) >= score(first));
      const agreement = (votes.get(first) ?? 0) >= 2;
      style = first + alternative + (broadMatch || !agreement || alternative ? ' (tentative)' : '');
    }
  }
  return {genre, mood, style};
}

type Clip = AudioReport['profile']['clips'][number];

function timestamp(seconds: number) {
  return Math.floor(seconds / 60) + ':' + (seconds % 60).toFixed(1).padStart(4, '0');
}

function AudioAnalysis({file}: {file: File}) {
  const [url, setUrl] = useState('');
  const [spectrum, setSpectrum] = useState('');
  const [tags, setTags] = useState<MusicTags | null>(null);
  const [tagStatus, setTagStatus] = useState('');
  const [showSpectrum, setShowSpectrum] = useState(true);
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
    setSpectrum('');
    setTags(null);
    setTagStatus('');
    setClip(null);
    setPosition(0);
    stopAt.current = null;
    try {
      const result = await analyzeAudio(file);
      setReport(result);
      setClip(result.profile.clips[0] ?? null);
      setSpectrum(await createSpectrogram(file).catch(() => ''));
      if (result.rmsDb < -60 || result.duration < 1) {
        setTagStatus('Not enough audible material for suggestions.');
      } else {
        setTagStatus('Analyzing genre and mood. The first run downloads the model.');
        try {
          setTags(await classifyMusic(file));
          setTagStatus('');
        } catch (error) {
          classifier = undefined;
          console.error('Artuper genre analysis failed', error);
          setTagStatus('Genre analysis failed. Select Analyze track to retry.');
        }
      }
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
        {spectrum && <button type="button" onClick={() => setShowSpectrum(!showSpectrum)}>{showSpectrum ? 'Show waveform' : 'Show spectrogram'}</button>}
        {spectrum && showSpectrum && <small>40 Hz at the bottom, 12 kHz at the top. Brighter colors show stronger frequencies. Click the plot to seek.</small>}
        <svg viewBox="0 0 384 80" width="100%" role="img" aria-label={spectrum && showSpectrum ? 'Spectrogram with clip regions and playback position' : 'Audio waveform with clip regions and playback position'} onClick={event => {
          const bounds = event.currentTarget.getBoundingClientRect();
          seek(duration * Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)));
        }}>
          {spectrum && showSpectrum && <image href={spectrum} width="384" height="80" preserveAspectRatio="none" />}
          {(!spectrum || !showSpectrum) && report.waveform.map((value, i) => <rect key={i} x={i * 4} y={40 - Math.min(39, value * 39)} width="3" height={Math.max(1, Math.min(78, value * 78))} fill="#c5f56b" />)}
          {report.profile.clips.map(candidate => <rect key={candidate.start} x={x(candidate.start)} y="2" width={x(candidate.end - candidate.start)} height="76" fill="none" stroke="#c5f56b" strokeDasharray="2 3" />)}
          {clip && <rect x={x(clip.start)} y="2" width={x(clip.end - clip.start)} height="76" fill="#80adff" fillOpacity=".23" stroke="#80adff" strokeWidth="2" />}
          {clip && [clip.start, clip.end].map((time, index) => <line key={index} x1={x(time)} x2={x(time)} y1="0" y2="80" stroke="#80adff" strokeWidth="3" />)}
          <line x1={x(position)} x2={x(position)} y1="0" y2="80" stroke="white" strokeWidth="2" />
        </svg>
        <div style={{display: 'flex', justifyContent: 'space-between'}}><small>0:00</small><small>{timestamp(duration / 2)}</small><small>{timestamp(duration)}</small></div>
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
          <dt>Suggested genre</dt><dd>{tags?.genre ?? '—'}</dd>
          <dt>Suggested subgenre</dt><dd>{tags?.style ?? '—'}</dd>
          <dt>Suggested mood</dt><dd>{tags?.mood ?? '—'}</dd>
          <dt>Similar artists</dt><dd>Reference catalogue unavailable</dd>
        </dl>
        {tagStatus && <p role="status">{tagStatus}</p>}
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
