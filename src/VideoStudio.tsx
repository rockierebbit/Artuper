import {useEffect, useRef, useState} from 'react';
import {analyzeAudio, type AudioReport} from './audio';
import type {CreativeSelection} from './CampaignPlan';

const styles = {
  Cinematic: ['#94684b', 'Slow push-in, reveal the title on the first strong hit.'],
  'Underground Rave': ['#52299f', 'Open close to the action, then reveal a warehouse-scale scene.'],
  'Surreal Viral': ['#bb477e', 'Open with an impossible object and transform it on the beat.'],
  'Dark Techno': ['#533aaa', 'Use stark silhouettes and industrial geometry.'],
  'Emotional & Nostalgic': ['#964d65', 'Start with an intimate detail and widen at the payoff.'],
  'Retro VHS': ['#9d573c', 'Use analog framing and a deliberate jump cut.'],
  Futuristic: ['#136e82', 'Reveal a neon environment through a moving lens.'],
  'High Energy': ['#a74032', 'Show the strongest visual immediately, then cut on accents.'],
  'Humor & Absurd': ['#8c6421', 'Set up an ordinary scene and flip the premise on the beat.'],
  'Abstract Visualizer': ['#653cbc', 'Grow geometric forms from the bass and open on the drop.'],
} as const;
type Style = keyof typeof styles;
type Region = {start: number; end: number};

async function renderVideo(
  file: File, region: Region, palette: string, title: string, artist: string,
  photo: File | null, bpm: number | null, creative?: CreativeSelection | null,
) {
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 1280;
  const paint = canvas.getContext('2d');
  if (!paint || !canvas.captureStream || typeof MediaRecorder === 'undefined') {
    throw new Error('Video export is unavailable in this browser.');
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
    if (duration <= 0 || region.end > buffer.duration + 0.02) throw new Error('Select a clip within the track.');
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
      recorder.onerror = () => reject(new Error('Video recording failed.'));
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
    if (!video.size) throw new Error('The browser returned an empty video.');
    return video;
  } finally {
    cancelAnimationFrame(frame);
    photoBitmap?.close();
    stream?.getTracks().forEach(track => track.stop());
    await audio.close();
  }
}

export default function VideoStudio({file, artist, selected, analysis, confirmedBpm, creative}: {
  file: File;
  artist: string;
  selected?: Region | null;
  analysis?: AudioReport | null;
  confirmedBpm?: number | null;
  creative?: CreativeSelection | null;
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
  useEffect(() => () => URL.revokeObjectURL(resultUrl.current), []);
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
    catch { setError('Could not analyze this audio file. Try MP3 or WAV.'); }
    finally { setBusy(false); }
  }

  async function exportVideo() {
    setBusy(true);
    setError('');
    try {
      const title = file.name.replace(/\.[^.]+$/, '').replace(/^.+?\s+[-–—]\s+/, '');
      const video = await renderVideo(file, {start, end}, styles[actualStyle][0], title, artist.trim(), photo, bpm, creative);
      URL.revokeObjectURL(resultUrl.current);
      resultUrl.current = URL.createObjectURL(video);
      setResult({url: resultUrl.current, extension: video.type.includes('mp4') ? 'mp4' : 'webm'});
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Video export failed.'); }
    finally { setBusy(false); }
  }

  return <section aria-labelledby="video-studio">
    <h2 id="video-studio">AI Music Video &amp; Ads Generator</h2>
    <p>Create a vertical, audio-reactive promo locally.</p>
    {creative && <p role="status">Campaign creative {creative.variant} · {creative.hook} · {creative.cta}</p>}
    {!report && <button type="button" disabled={busy} onClick={() => void analyze()}>Analyze for video</button>}
    {report && <p>{bpm ? `${bpm} BPM (${confirmedBpm ? 'confirmed' : 'estimated'})` : 'Tempo unclear'} · {report.profile.key ?? 'Key unclear'} · {report.profile.activity}</p>}
    {report && energyLift && energyLift.change > 0.1 && <p>
      Possible energy lift near {(energyLift.index * sourceDuration / report.waveform.length).toFixed(1)} s.
      {' '}<button type="button" onClick={() => setManualStart(Math.max(0, energyLift.index * sourceDuration / report.waveform.length - 2))}>Start just before the lift</button>
    </p>}
    <label>Duration<select value={duration} onChange={event => setDuration(Number(event.target.value))}>
      {choices.map(value => <option key={value} value={value}>{value} seconds</option>)}
    </select></label>
    {report && <label>Clip start · {start.toFixed(1)} s<input type="range" min={0} max={maxStart} step={0.1} value={start} onChange={event => setManualStart(Number(event.target.value))}/></label>}
    {report && <button type="button" onClick={() => setManualStart(null)}>Use suggested clip</button>}
    <label>Visual style<select value={style} onChange={event => setStyle(event.target.value as Style | 'Automatic')}>
      <option>Automatic</option>{Object.keys(styles).map(name => <option key={name}>{name}</option>)}
    </select></label>
    <label>Artist photo<input type="file" accept="image/*" onChange={event => setPhoto(event.target.files?.[0] ?? null)}/></label>
    <label>Reference link<input type="url" value={reference} onChange={event => setReference(event.target.value)}/></label>
    <label>Reference video<input type="file" accept="video/*" onChange={event => setReferenceFile(event.target.files?.[0] ?? null)}/></label>
    {(reference || referenceFile) && <label>What to borrow from the reference<textarea value={referenceNotes} onChange={event => setReferenceNotes(event.target.value)} placeholder="e.g. Close-up hook, quick reveal, slower ending" /></label>}
    <h3>Creative brief · {actualStyle}</h3>
    <p>{styles[actualStyle][1]} End with a clear listening prompt.</p>
    {referenceNotes.trim() && (reference || referenceFile) && <p>Reference direction · {referenceNotes.trim()}</p>}
    <p><a href="https://ads.tiktok.com/business/creativecenter/" target="_blank" rel="noreferrer">Find references in TikTok Creative Center</a></p>
    <button type="button" disabled={!report || busy || duration > sourceDuration} onClick={() => void exportVideo()}>Render vertical promo</button>
    {report && duration > sourceDuration && <p>Select a duration that fits the track.</p>}
    {busy && <p role="status">{report ? 'Rendering in real time. Keep this tab open.' : 'Analyzing audio…'}</p>}
    {error && <p role="alert">{error}</p>}
    {result && <><video src={result.url} controls style={{width: 'min(100%, 300px)', display: 'block', margin: '16px 0'}}/><a href={result.url} download={`artuper-promo.${result.extension}`}>Download promo</a></>}
  </section>;
}
