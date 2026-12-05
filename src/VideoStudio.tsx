import {useEffect, useRef, useState} from 'react';
import {analyzeAudio, type AudioReport} from './audio';
import type {CreativeSelection} from './CampaignPlan';

const styles = {
  Cinematic: {color: '#94684b', label: 'Cinematic', direction: 'Start with a slow push-in. Reveal the title on the first strong beat.'},
  'Underground Rave': {color: '#52299f', label: 'Underground rave', direction: 'Start in the middle of the action, then pull back to reveal the venue.'},
  'Surreal Viral': {color: '#bb477e', label: 'Surreal', direction: 'Show an impossible object and make it change shape in time with the track.'},
  'Dark Techno': {color: '#533aaa', label: 'Dark techno', direction: 'Use strong silhouettes and industrial shapes.'},
  'Emotional & Nostalgic': {color: '#964d65', label: 'Emotional / nostalgic', direction: 'Start with an intimate detail. Reveal a wider shot at the climax.'},
  'Retro VHS': {color: '#9d573c', label: 'Retro VHS', direction: 'Pair an analog-looking shot with a deliberate jump cut.'},
  Futuristic: {color: '#136e82', label: 'Futuristic', direction: 'Use a moving camera to reveal a neon-lit setting.'},
  'High Energy': {color: '#a74032', label: 'High energy', direction: 'Lead with your strongest image. Time the following cuts to key beats.'},
  'Humor & Absurd': {color: '#8c6421', label: 'Funny / absurd', direction: 'Start with an ordinary scene, then surprise the viewer when the rhythm changes.'},
  'Abstract Visualizer': {color: '#653cbc', label: 'Abstract visualizer', direction: 'Make the shapes grow with the bass, then reveal the full image at the drop.'},
} as const;
type Style = keyof typeof styles;
type Region = {start: number; end: number};

const activityLabels: Record<string, string> = {
  'High signal level': 'High signal level',
  'Moderate signal level': 'Moderate signal level',
  'Low signal level': 'Low signal level',
};

function durationLabel(value: number) {
  return new Intl.NumberFormat('en', {maximumFractionDigits: 3}).format(value) + ' s';
}

async function renderVideo(
  file: File, region: Region, palette: string, title: string, artist: string,
  photo: File | null, bpm: number | null, creative?: CreativeSelection | null,
) {
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 1280;
  const paint = canvas.getContext('2d');
  if (!paint || !canvas.captureStream || typeof MediaRecorder === 'undefined') {
    throw new Error('This browser does not support video export.');
  }
  const audio = new AudioContext();
  let stream: MediaStream | undefined;
  let frame = 0;
  let photoBitmap: ImageBitmap | undefined;
  try {
    await audio.resume();
    const buffer = await audio.decodeAudioData(await file.arrayBuffer());
    if (photo) photoBitmap = await createImageBitmap(photo);
    const duration = region.end - region.start;
    if (duration <= 0 || region.end > buffer.duration + 0.02) throw new Error('Choose a start time and length that fit within the track.');
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const analyser = audio.createAnalyser();
    const destination = audio.createMediaStreamDestination();
    source.connect(analyser);
    analyser.connect(destination);
    const spectrum = new Uint8Array(analyser.frequencyBinCount);
    stream = canvas.captureStream(30);
    stream.addTrack(destination.stream.getAudioTracks()[0]);
    const mimeType = ['video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'].find(x => MediaRecorder.isTypeSupported(x));
    const recorder = new MediaRecorder(stream, mimeType ? {mimeType} : undefined);
    const chunks: Blob[] = [];
    const done = new Promise<Blob>((resolve, reject) => {
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => resolve(new Blob(chunks, {type: recorder.mimeType || 'video/webm'}));
      recorder.onerror = () => reject(new Error('Could not record the clip.'));
    });
    const start = audio.currentTime + 0.05;
    function draw() {
      if (!paint) return;
      const time = Math.max(0, audio.currentTime - start);
      const hookEnd = Math.min(2, duration / 3);
      const opening = time < hookEnd;
      const closing = time >= duration - hookEnd;
      analyser.getByteFrequencyData(spectrum);
      const bass = spectrum.slice(1, 13).reduce((sum, value) => sum + value, 0) / (12 * 255);
      const pulse = bpm ? Math.exp(-7 * ((time * bpm / 60) % 1)) : 0;
      paint.fillStyle = '#100a19';
      paint.fillRect(0, 0, 720, 1280);
      if (photoBitmap) {
        const scale = Math.max(720 / photoBitmap.width, 1280 / photoBitmap.height) * (1 + 0.035 * pulse);
        const w = photoBitmap.width * scale, h = photoBitmap.height * scale;
        paint.drawImage(photoBitmap, (720 - w) / 2, (1280 - h) / 2, w, h);
      }
      const gradient = paint.createLinearGradient(0, 0, 720, 1280);
      gradient.addColorStop(0, photoBitmap ? '#100a1940' : palette);
      gradient.addColorStop(1, '#100a19');
      paint.fillStyle = gradient;
      paint.fillRect(0, 0, 720, 1280);
      paint.strokeStyle = '#fff9';
      for (let i = 0; i < (opening && creative?.variant === 'B' ? 0 : 5); i++) {
        paint.beginPath();
        paint.lineWidth = 2 + i;
        paint.arc(360, 515, 70 + i * 40 + bass * 45 + pulse * 10, time + i, time + i + 4.7);
        paint.stroke();
      }
      paint.fillStyle = '#fff';
      paint.textAlign = 'center';
      paint.font = '700 58px system-ui';
      paint.fillText(opening && creative ? creative.hook : title, 360, 920, 600);
      paint.font = '500 29px system-ui';
      paint.fillText(artist, 360, 975, 600);
      paint.font = '600 23px system-ui';
      paint.fillText(closing ? creative?.cta ?? 'LISTEN NOW' : 'NEW MUSIC', 360, 1050, 600);
      frame = requestAnimationFrame(draw);
    }
    source.onended = () => { if (recorder.state === 'recording') recorder.stop(); };
    recorder.start();
    source.start(start, region.start, duration);
    draw();
    const video = await done;
    if (!video.size) throw new Error('The browser returned an empty file. Try creating the clip again.');
    return video;
  } finally {
    cancelAnimationFrame(frame);
    photoBitmap?.close();
    stream?.getTracks().forEach(track => track.stop());
    await audio.close();
  }
}

export default function VideoStudio({file, artist, selected, analysis, confirmedBpm, creative, active = true}: {
  file: File;
  artist: string;
  selected?: Region | null;
  analysis?: AudioReport | null;
  confirmedBpm?: number | null;
  creative?: CreativeSelection | null;
  active?: boolean;
}) {
  const [videoReport, setReport] = useState<AudioReport | null>(null);
  const report = analysis ?? videoReport;
  const [duration, setDuration] = useState(15);
  const [manualStart, setManualStart] = useState<number | null>(null);
  const [style, setStyle] = useState<Style | 'Automatic'>('Automatic');
  const [photo, setPhoto] = useState<File | null>(null);
  const [reference, setReference] = useState('');
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const [referenceNotes, setReferenceNotes] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{url: string; extension: string} | null>(null);
  const resultUrl = useRef('');
  const preview = useRef<HTMLVideoElement>(null);
  useEffect(() => () => URL.revokeObjectURL(resultUrl.current), []);
  useEffect(() => {
    if (!active) preview.current?.pause();
  }, [active]);
  const campaignDuration = creative?.clip
    ? Number((creative.clip.end - creative.clip.start).toFixed(3))
    : null;
  const choices = [...new Set([6, 10, 15, 20, 30, ...(campaignDuration ? [campaignDuration] : [])])].sort((a, b) => a - b);
  useEffect(() => {
    if (!creative) return;
    setDuration(campaignDuration ?? 15);
    setManualStart(creative.clip?.start ?? null);
  }, [creative, campaignDuration]);
  const sourceDuration = report?.duration ?? 0;
  const bpm = confirmedBpm ?? report?.bpm ?? null;
  const actualStyle = style === 'Automatic'
    ? (bpm ?? 0) >= 125 ? 'High Energy' : 'Cinematic'
    : style;
  const visual = styles[actualStyle];
  const maxStart = Math.max(0, sourceDuration - duration);
  const start = Math.min(maxStart, manualStart ?? selected?.start ?? report?.profile.clips[0]?.start ?? 0);
  const end = start + duration;
  const energyLift = report?.waveform.reduce((best, value, index, values) => {
    if (index < 3) return best;
    const before = (values[index - 1] + values[index - 2] + values[index - 3]) / 3;
    const change = value - before;
    return change > best.change ? {index, change} : best;
  }, {index: 0, change: 0});

  async function analyze() {
    setBusy(true);
    setError('');
    try { setReport(await analyzeAudio(file)); }
    catch { setError('Could not read this file. Try an MP3 or WAV file.'); }
    finally { setBusy(false); }
  }

  async function exportVideo() {
    setBusy(true);
    setError('');
    try {
      const title = file.name.replace(/\.[^.]+$/, '').replace(/^.+?\s+[-–—]\s+/, '');
      const video = await renderVideo(file, {start, end}, visual.color, title, artist.trim(), photo, bpm, creative);
      URL.revokeObjectURL(resultUrl.current);
      resultUrl.current = URL.createObjectURL(video);
      setResult({url: resultUrl.current, extension: video.type.includes('mp4') ? 'mp4' : 'webm'});
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not create the clip.'); }
    finally { setBusy(false); }
  }

  return <section aria-labelledby="video-studio">
    <h2 id="video-studio">Video studio</h2>
    <p>Choose an excerpt and a style to create a vertical 9:16 clip. The animation reacts to the music and renders in this browser.</p>
    {creative && <p role="status">Campaign variant {creative.variant} · {creative.hook} · {creative.cta}</p>}
    {!report && <button type="button" disabled={busy} onClick={() => void analyze()}>Analyze track for video</button>}
    {report && <p>{bpm ? `${bpm} BPM (${confirmedBpm ? 'confirmed' : 'estimated'})` : 'Tempo unknown'} · {report.profile.key ?? 'Key unknown'}{activityLabels[report.profile.activity] && ' · ' + activityLabels[report.profile.activity]}</p>}
    <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: 12}}>
      <label>Clip length<select value={duration} onChange={event => setDuration(Number(event.target.value))}>
        {choices.map(value => <option key={value} value={value}>{durationLabel(value)}</option>)}
      </select></label>
      <label>Visual style<select value={style} onChange={event => setStyle(event.target.value as Style | 'Automatic')}>
        <option value="Automatic">Choose automatically</option>
        {(Object.keys(styles) as Style[]).map(name => <option key={name} value={name}>{styles[name].label}</option>)}
      </select></label>
    </div>
    {report && <label>Excerpt · {durationLabel(start)}–{durationLabel(end)}<input type="range" min={0} max={maxStart} step={0.1} value={start} onChange={event => setManualStart(Number(event.target.value))}/></label>}
    {report && manualStart !== null && <button type="button" onClick={() => setManualStart(null)}>Use suggested start time</button>}
    <label>Photo or cover art <small>(optional)</small><input type="file" accept="image/*" onChange={event => setPhoto(event.target.files?.[0] ?? null)}/></label>
    <details>
      <summary>References and editing ideas</summary>
      <p><strong>{visual.label}</strong> is the suggested direction. {visual.direction}</p>
      <p>Use these ideas for further editing. The clip created here includes your chosen background, music, and text.</p>
      {report && energyLift && energyLift.change > 0.1 && <p>
        The energy may pick up at around {durationLabel(energyLift.index * sourceDuration / report.waveform.length)}.
        <button type="button" onClick={() => setManualStart(Math.max(0, energyLift.index * sourceDuration / report.waveform.length - 2))}>Start just before the energy picks up</button>
      </p>}
      <label>Reference link<input type="url" value={reference} onChange={event => setReference(event.target.value)}/></label>
      <label>Reference video<input type="file" accept="video/*" onChange={event => setReferenceFile(event.target.files?.[0] ?? null)}/></label>
      {(reference || referenceFile) && <label>Reference notes<textarea value={referenceNotes} onChange={event => setReferenceNotes(event.target.value)} placeholder="e.g. Open with a close-up and end on a quieter shot" /></label>}
      <p><a href="https://ads.tiktok.com/business/creativecenter/" target="_blank" rel="noreferrer">See examples in TikTok Creative Center</a></p>
    </details>
    <button type="button" disabled={!report || busy || duration > sourceDuration} onClick={() => void exportVideo()}>Create vertical clip</button>
    {report && duration > sourceDuration && <p>Choose a shorter clip that fits within the track.</p>}
    {busy && <p role="status">{report ? 'Rendering the clip in real time. Keep this tab open.' : 'Analyzing audio…'}</p>}
    {error && <p role="alert">{error}</p>}
    {result && <>
      <h3>Clip preview</h3>
      <video ref={preview} src={result.url} controls playsInline aria-label="Promotional clip preview" style={{width: 'min(100%, 300px)', display: 'block', margin: '16px 0'}}/>
      <a href={result.url} download={`artuper-promo.${result.extension}`}>Download clip ({result.extension.toUpperCase()})</a>
    </>}
  </section>;
}
