import VideoStudio from './VideoStudio';
import CampaignPlan, {type CreativeSelection} from './CampaignPlan';
import TrackProfileEditor, {type TrackCorrections} from './TrackProfile';
import ReleaseOutreach from './ReleaseOutreach';
import ReleaseProjectsPanel from './ReleaseProjectsPanel';
import useReleaseWorkspace from './useReleaseWorkspace';
import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';
import {analyzeAudio,type AudioReport} from './audio';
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

const discogsStyles: Record<string, string[]> = {
  "Blues": ["Boogie Woogie","Chicago Blues","Country Blues","Delta Blues","Electric Blues","Harmonica Blues","Jump Blues","Louisiana Blues","Modern Electric Blues","Piano Blues","Rhythm & Blues","Texas Blues"],
  "Brass & Military": ["Brass Band","Marches","Military"],
  "Children's": ["Educational","Nursery Rhymes","Story"],
  "Classical": ["Baroque","Choral","Classical","Contemporary","Impressionist","Medieval","Modern","Neo-Classical","Neo-Romantic","Opera","Post-Modern","Renaissance","Romantic"],
  "Electronic": ["Abstract","Acid","Acid House","Acid Jazz","Ambient","Bassline","Beatdown","Berlin-School","Big Beat","Bleep","Breakbeat","Breakcore","Breaks","Broken Beat","Chillwave","Chiptune","Dance-pop","Dark Ambient","Darkwave","Deep House","Deep Techno","Disco","Disco Polo","Donk","Downtempo","Drone","Drum n Bass","Dub","Dub Techno","Dubstep","Dungeon Synth","EBM","Electro","Electro House","Electroclash","Euro House","Euro-Disco","Eurobeat","Eurodance","Experimental","Freestyle","Future Jazz","Gabber","Garage House","Ghetto","Ghetto House","Glitch","Goa Trance","Grime","Halftime","Hands Up","Happy Hardcore","Hard House","Hard Techno","Hard Trance","Hardcore","Hardstyle","Hi NRG","Hip Hop","Hip-House","House","IDM","Illbient","Industrial","Italo House","Italo-Disco","Italodance","Jazzdance","Juke","Jumpstyle","Jungle","Latin","Leftfield","Makina","Minimal","Minimal Techno","Modern Classical","Musique Concrète","Neofolk","New Age","New Beat","New Wave","Noise","Nu-Disco","Power Electronics","Progressive Breaks","Progressive House","Progressive Trance","Psy-Trance","Rhythmic Noise","Schranz","Sound Collage","Speed Garage","Speedcore","Synth-pop","Synthwave","Tech House","Tech Trance","Techno","Trance","Tribal","Tribal House","Trip Hop","Tropical House","UK Garage","Vaporwave"],
  "Folk, World, & Country": ["African","Bluegrass","Cajun","Canzone Napoletana","Catalan Music","Celtic","Country","Fado","Flamenco","Folk","Gospel","Highlife","Hillbilly","Hindustani","Honky Tonk","Indian Classical","Laïkó","Nordic","Pacific","Polka","Raï","Romani","Soukous","Séga","Volksmusik","Zouk","Éntekhno"],
  "Funk / Soul": ["Afrobeat","Boogie","Contemporary R&B","Disco","Free Funk","Funk","Gospel","Neo Soul","New Jack Swing","P.Funk","Psychedelic","Rhythm & Blues","Soul","Swingbeat","UK Street Soul"],
  "Hip Hop": ["Bass Music","Boom Bap","Bounce","Britcore","Cloud Rap","Conscious","Crunk","Cut-up/DJ","DJ Battle Tool","Electro","G-Funk","Gangsta","Grime","Hardcore Hip-Hop","Horrorcore","Instrumental","Jazzy Hip-Hop","Miami Bass","Pop Rap","Ragga HipHop","RnB/Swing","Screw","Thug Rap","Trap","Trip Hop","Turntablism"],
  "Jazz": ["Afro-Cuban Jazz","Afrobeat","Avant-garde Jazz","Big Band","Bop","Bossa Nova","Contemporary Jazz","Cool Jazz","Dixieland","Easy Listening","Free Improvisation","Free Jazz","Fusion","Gypsy Jazz","Hard Bop","Jazz-Funk","Jazz-Rock","Latin Jazz","Modal","Post Bop","Ragtime","Smooth Jazz","Soul-Jazz","Space-Age","Swing"],
  "Latin": ["Afro-Cuban","Baião","Batucada","Beguine","Bolero","Boogaloo","Bossanova","Cha-Cha","Charanga","Compas","Cubano","Cumbia","Descarga","Forró","Guaguancó","Guajira","Guaracha","MPB","Mambo","Mariachi","Merengue","Norteño","Nueva Cancion","Pachanga","Porro","Ranchera","Reggaeton","Rumba","Salsa","Samba","Son","Son Montuno","Tango","Tejano","Vallenato"],
  "Non-Music": ["Audiobook","Comedy","Dialogue","Education","Field Recording","Interview","Monolog","Poetry","Political","Promotional","Radioplay","Religious","Spoken Word"],
  "Pop": ["Ballad","Bollywood","Bubblegum","Chanson","City Pop","Europop","Indie Pop","J-pop","K-pop","Kayōkyoku","Light Music","Music Hall","Novelty","Parody","Schlager","Vocal"],
  "Reggae": ["Calypso","Dancehall","Dub","Lovers Rock","Ragga","Reggae","Reggae-Pop","Rocksteady","Roots Reggae","Ska","Soca"],
  "Rock": ["AOR","Acid Rock","Acoustic","Alternative Rock","Arena Rock","Art Rock","Atmospheric Black Metal","Avantgarde","Beat","Black Metal","Blues Rock","Brit Pop","Classic Rock","Coldwave","Country Rock","Crust","Death Metal","Deathcore","Deathrock","Depressive Black Metal","Doo Wop","Doom Metal","Dream Pop","Emo","Ethereal","Experimental","Folk Metal","Folk Rock","Funeral Doom Metal","Funk Metal","Garage Rock","Glam","Goregrind","Goth Rock","Gothic Metal","Grindcore","Grunge","Hard Rock","Hardcore","Heavy Metal","Indie Rock","Industrial","Krautrock","Lo-Fi","Lounge","Math Rock","Melodic Death Metal","Melodic Hardcore","Metalcore","Mod","Neofolk","New Wave","No Wave","Noise","Noisecore","Nu Metal","Oi","Parody","Pop Punk","Pop Rock","Pornogrind","Post Rock","Post-Hardcore","Post-Metal","Post-Punk","Power Metal","Power Pop","Power Violence","Prog Rock","Progressive Metal","Psychedelic Rock","Psychobilly","Pub Rock","Punk","Rock & Roll","Rockabilly","Shoegaze","Ska","Sludge Metal","Soft Rock","Southern Rock","Space Rock","Speed Metal","Stoner Rock","Surf","Symphonic Rock","Technical Death Metal","Thrash","Twist","Viking Metal","Yé-Yé"],
  "Stage & Screen": ["Musical","Score","Soundtrack","Theme"],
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
  // Discogs style vocabulary from the Essentia model metadata (400 classes).
  const genres = Object.keys(discogsStyles).concat('other music');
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
  if (!Object.hasOwn(discogsStyles, genre)) return {genre, mood, style: 'Unclear'};
  const comparisonFamilies = [genre];
  const candidates = [...new Set(comparisonFamilies.flatMap(family => [
    ...discogsStyles[family],
    ...(family === 'Electronic' ? Object.values(subgenres).flat() : []),
  ]).map(style => style.toLowerCase()))];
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
      style = broadMatch || !agreement || alternative ? 'Unclear' : first;
    }
  }
  return {genre, mood, style};
}

type Clip = AudioReport['profile']['clips'][number];

function timestamp(seconds: number) {
  return Math.floor(seconds / 60) + ':' + (seconds % 60).toFixed(1).padStart(4, '0');
}

function AudioAnalysis({file, onSelection, onAnalysis, corrections, initialReport, initialClip}: {
  file: File;
  onSelection: (clip: Clip | null) => void;
  onAnalysis: (report: AudioReport | null) => void;
  corrections: TrackCorrections | null;
  initialReport: AudioReport | null;
  initialClip: Clip | null;
}) {
  const [url, setUrl] = useState('');
  const [spectrum, setSpectrum] = useState('');
  const [tags, setTags] = useState<MusicTags | null>(null);
  const [tagStatus, setTagStatus] = useState('');
  const [showSpectrum, setShowSpectrum] = useState(true);
  const [report, setReport] = useState<AudioReport | null>(initialReport);
  const [clip, setClip] = useState<Clip | null>(initialClip);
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

  const restoredAnalysis = React.useRef(initialReport !== null);
  React.useEffect(() => {
    if (!restoredAnalysis.current) return;
    let active = true;
    createSpectrogram(file).then(spectrum => {
      if (active) setSpectrum(spectrum);
    }).catch(() => undefined);
    return () => {active = false;};
  }, [file]);

  React.useEffect(() => onSelection(clip), [clip, onSelection]);
  React.useEffect(() => onAnalysis(report), [report, onAnalysis]);

  async function run() {
    setBusy(true);
    setError('');
    setSpectrum('');
    setTags(null);
    setTagStatus('');
    setPosition(0);
    stopAt.current = null;
    try {
      const result = await analyzeAudio(file);
      setReport(result);
      setClip(previous => previous && previous.end <= result.duration ? previous : result.profile.clips[0] ?? null);
      setSpectrum(await createSpectrogram(file).catch(() => ''));
      if (corrections?.style) {
        setTagStatus('Using the confirmed style for this track.');
      } else if (result.rmsDb < -60 || result.duration < 1) {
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
          <dt>Tempo</dt><dd>{corrections?.bpm != null ? corrections.bpm + ' BPM (confirmed)' : tempo === null ? 'Uncertain' : tempo + ' BPM (estimated)'}</dd>
          {corrections?.style && <><dt>Confirmed style</dt><dd>{corrections.style}</dd></>}
          <dt>Model suggestion · genre</dt><dd>{tags?.genre ?? '—'}</dd>
          <dt>Model suggestion · subgenre</dt><dd>{tags?.style ?? '—'}</dd>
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
      if (active) setStatus('Saved audio could not be restored.');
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
      setStatus(file ? 'Saved in this browser for your next visit.' : 'Removed from browser storage.');
    } catch {
      setStatus('Could not update browser storage.');
    } finally {
      setBusy(false);
    }
  }

  return <>
    {allowRemember && track && track !== saved && <button type="button" disabled={busy} onClick={() => void save(track)}>Remember this audio on this device</button>}
    {saved && <button type="button" disabled={busy} onClick={() => void save(null)}>Forget saved audio</button>}
    {status && <small role="status">{status}</small>}
  </>;
}

const restoreRememberedAudio = () => savedAudio('readonly');

function App() {
  const {workspace, projects, dirty, busy, status, updateSettings, setTitle, selectTrack, save, open, startNew} = useReleaseWorkspace(restoreRememberedAudio);
  const {file: track, project, title, settings, revision} = workspace;
  const {artist, budget, channel, clip: selectedClip, draft, releaseDate, campaign} = settings;
  const analysis = settings.analysis ?? null;
  const [profile, setProfile] = useState<{revision: number; value: TrackCorrections | null} | null>(null);
  const [videoPlan, setVideoPlan] = useState<{revision: number; value: CreativeSelection} | null>(null);
  const corrections = profile?.revision === revision ? profile.value : null;
  const creative = videoPlan?.revision === revision ? videoPlan.value : null;
  const onProfile = React.useCallback((value: TrackCorrections | null) => setProfile({revision, value}), [revision]);
  const onSelection = React.useCallback((clip: Clip | null) => updateSettings({clip}), [updateSettings]);
  const onAnalysis = React.useCallback((report: AudioReport | null) => updateSettings({analysis: report}), [updateSettings]);
  const campaignBudget = Number(budget);
  const canDraft = track && artist.trim() && budget !== '' && Number.isFinite(campaignBudget) && campaignBudget >= 0 && campaignBudget <= 100000;

  function loadCreative(selection: CreativeSelection) {
    setVideoPlan({revision, value: selection});
    document.getElementById('video-studio')?.scrollIntoView({block: 'start'});
  }

  return <main>
    <header><strong>artuper.</strong><span>Prototype · No live advertising</span></header>
    <h1>Grow real fans.</h1>
    <p>Build your next music campaign.</p>
    <ReleaseProjectsPanel projects={projects} activeId={project?.id ?? null} name={title} setName={setTitle}
      releaseDate={releaseDate} setReleaseDate={value => updateSettings({releaseDate: value})}
      hasTrack={track !== null} dirty={dirty} busy={busy} status={status}
      onSave={() => void save()} onOpen={id => void open(id)} onNew={startNew}/>
    <section>
      <h2>01 / Your release</h2>
      <label>Artist<input value={artist} onChange={event => updateSettings({artist: event.target.value})} placeholder="Artist name"/></label>
      {project ? <small>Audio is saved in this project. Start a new project for another track.</small>
        : <label>Audio file<input key={revision} type="file" accept="audio/*,.wav,.mp3,.flac" disabled={busy}
          onChange={event => selectTrack(event.target.files?.[0] ?? null)}/></label>}
      <p>{track ? track.name + ' · ' + (track.size / 1048576).toFixed(1) + ' MB · selected locally' : 'No track selected'}</p>
      <small>Files are processed locally and are not uploaded.</small>
      <RememberAudio track={track} allowRemember={!project}/>
      {track && <>
        <AudioAnalysis key={'analysis-' + revision} file={track} onSelection={onSelection} onAnalysis={onAnalysis}
          initialReport={analysis} initialClip={selectedClip} corrections={corrections} />
        <TrackProfileEditor key={'profile-' + revision} file={track} onChange={onProfile}/>
      </>}
    </section>
    <section>
      <h2>02 / Campaign draft</h2>
      <label>Channel<select value={channel} onChange={event => updateSettings({channel: event.target.value as typeof channel})}>
        <option>Meta</option><option>YouTube</option>
      </select></label>
      <label>Total budget (PLN)<input type="number" min="0" max="100000" value={budget} onChange={event => updateSettings({budget: event.target.value})}/></label>
      <button disabled={!canDraft} onClick={() => updateSettings({draft: true})}>Build campaign plan</button>
      {draft && canDraft && track && <>
        <CampaignPlan key={'campaign-' + revision} artist={artist.trim()} filename={track.name} channel={channel} budget={campaignBudget} clip={selectedClip}
          style={corrections?.style} bpm={corrections?.bpm ?? analysis?.bpm} bpmConfirmed={corrections?.bpm != null}
          settings={campaign} onSettingsChange={next => updateSettings({campaign: next})} onSelectCreative={loadCreative}/>
      </>}
    </section>
    {track && <ReleaseOutreach key={'outreach-' + revision} file={track} artist={artist}
      style={corrections?.style} clip={selectedClip}/>}
    {track && <VideoStudio key={'video-' + revision} file={track} artist={artist} selected={selectedClip}
      analysis={analysis} confirmedBpm={corrections?.bpm} creative={creative}/>}
    <section>
      <h2>03 / Fan acquisition</h2>
      <p>No campaign data yet.</p>
      <small>Qualified visits, conversions and consent-based fan acquisition will appear after integrations are connected.</small>
    </section>
  </main>;
}
createRoot(document.getElementById('root')!).render(<App/>);
