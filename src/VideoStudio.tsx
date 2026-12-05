import {useEffect, useRef, useState} from 'react';
import {analyzeAudio, type AudioReport} from './audio';
import type {CreativeSelection} from './CampaignPlan';

const styles = {
  Cinematic: {color: '#94684b', label: 'Filmowy', direction: 'Zacznij od powolnego najazdu. Pokaż tytuł przy pierwszym mocnym akcencie.'},
  'Underground Rave': {color: '#52299f', label: 'Underground rave', direction: 'Zacznij w środku akcji, a potem pokaż całą halę.'},
  'Surreal Viral': {color: '#bb477e', label: 'Surrealistyczny', direction: 'Pokaż niemożliwy obiekt i zmień jego kształt w rytm utworu.'},
  'Dark Techno': {color: '#533aaa', label: 'Mroczne techno', direction: 'Użyj mocnych sylwetek i industrialnych kształtów.'},
  'Emotional & Nostalgic': {color: '#964d65', label: 'Emocjonalny / nostalgiczny', direction: 'Zacznij od osobistego detalu. Odsłoń szerszy kadr w kulminacji.'},
  'Retro VHS': {color: '#9d573c', label: 'Retro VHS', direction: 'Połącz analogowy kadr z celowym, gwałtownym cięciem.'},
  Futuristic: {color: '#136e82', label: 'Futurystyczny', direction: 'Pokaż neonowe otoczenie przez obiektyw w ruchu.'},
  'High Energy': {color: '#a74032', label: 'Dynamiczny', direction: 'Zacznij od najmocniejszego obrazu. Kolejne cięcia dopasuj do akcentów.'},
  'Humor & Absurd': {color: '#8c6421', label: 'Humorystyczny / absurdalny', direction: 'Zacznij od zwykłej sceny i zaskocz widza przy zmianie rytmu.'},
  'Abstract Visualizer': {color: '#653cbc', label: 'Abstrakcyjny wizualizer', direction: 'Powiększaj figury wraz z basem, a pełny obraz pokaż przy dropie.'},
} as const;
type Style = keyof typeof styles;
type Region = {start: number; end: number};

const activityLabels: Record<string, string> = {
  'High signal level': 'wysoki poziom sygnału',
  'Moderate signal level': 'umiarkowany poziom sygnału',
  'Low signal level': 'niski poziom sygnału',
};

function durationLabel(value: number) {
  return new Intl.NumberFormat('pl-PL', {maximumFractionDigits: 3}).format(value) + ' s';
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
    throw new Error('Ta przeglądarka nie obsługuje eksportu wideo.');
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
    if (duration <= 0 || region.end > buffer.duration + 0.02) throw new Error('Ustaw początek i długość tak, by fragment mieścił się w utworze.');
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
      recorder.onerror = () => reject(new Error('Nagrywanie klipu się nie powiodło.'));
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
    if (!video.size) throw new Error('Przeglądarka zwróciła pusty plik. Spróbuj utworzyć klip ponownie.');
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
    catch { setError('Nie udało się odczytać tego pliku. Spróbuj użyć MP3 lub WAV.'); }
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
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Nie udało się utworzyć klipu.'); }
    finally { setBusy(false); }
  }

  return <section aria-labelledby="video-studio">
    <h2 id="video-studio">Studio wideo</h2>
    <p>Wybierz fragment i styl, a następnie utwórz pionowy klip 9:16. Animacja reaguje na muzykę i powstaje w tej przeglądarce.</p>
    {creative && <p role="status">Wariant kampanii {creative.variant} · {creative.hook} · {creative.cta}</p>}
    {!report && <button type="button" disabled={busy} onClick={() => void analyze()}>Przeanalizuj utwór do wideo</button>}
    {report && <p>{bpm ? `${bpm} BPM (${confirmedBpm ? 'potwierdzone' : 'szacowane'})` : 'Nie ustalono tempa'} · {report.profile.key?.replace(' minor', '-moll').replace(' major', '-dur') ?? 'Nie ustalono tonacji'}{activityLabels[report.profile.activity] && ' · ' + activityLabels[report.profile.activity]}</p>}
    <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: 12}}>
      <label>Długość klipu<select value={duration} onChange={event => setDuration(Number(event.target.value))}>
        {choices.map(value => <option key={value} value={value}>{durationLabel(value)}</option>)}
      </select></label>
      <label>Styl wizualny<select value={style} onChange={event => setStyle(event.target.value as Style | 'Automatic')}>
        <option value="Automatic">Dobierz automatycznie</option>
        {(Object.keys(styles) as Style[]).map(name => <option key={name} value={name}>{styles[name].label}</option>)}
      </select></label>
    </div>
    {report && <label>Fragment · {durationLabel(start)} – {durationLabel(end)}<input type="range" min={0} max={maxStart} step={0.1} value={start} onChange={event => setManualStart(Number(event.target.value))}/></label>}
    {report && manualStart !== null && <button type="button" onClick={() => setManualStart(null)}>Wróć do proponowanego początku</button>}
    <label>Zdjęcie lub okładka <small>(opcjonalnie)</small><input type="file" accept="image/*" onChange={event => setPhoto(event.target.files?.[0] ?? null)}/></label>
    <details>
      <summary>Inspiracje i pomysły na montaż</summary>
      <p>Proponowany kierunek: <strong>{visual.label}</strong>. {visual.direction}</p>
      <p>Te wskazówki przydadzą się przy dalszym montażu. Tutaj powstanie wizualizer z wybranym tłem, muzyką i napisami.</p>
      {report && energyLift && energyLift.change > 0.1 && <p>
        Możliwy wzrost energii około {durationLabel(energyLift.index * sourceDuration / report.waveform.length)}.
        <button type="button" onClick={() => setManualStart(Math.max(0, energyLift.index * sourceDuration / report.waveform.length - 2))}>Ustaw początek tuż przed wzrostem energii</button>
      </p>}
      <label>Link do inspiracji<input type="url" value={reference} onChange={event => setReference(event.target.value)}/></label>
      <label>Wideo referencyjne<input type="file" accept="video/*" onChange={event => setReferenceFile(event.target.files?.[0] ?? null)}/></label>
      {(reference || referenceFile) && <label>Notatka o inspiracji<textarea value={referenceNotes} onChange={event => setReferenceNotes(event.target.value)} placeholder="np. bliski kadr na początku i spokojniejsze zakończenie" /></label>}
      <p><a href="https://ads.tiktok.com/business/creativecenter/" target="_blank" rel="noreferrer">Zobacz przykłady w TikTok Creative Center</a></p>
    </details>
    <button type="button" disabled={!report || busy || duration > sourceDuration} onClick={() => void exportVideo()}>Utwórz klip pionowy</button>
    {report && duration > sourceDuration && <p>Wybierz krótszy klip, który mieści się w utworze.</p>}
    {busy && <p role="status">{report ? 'Tworzę klip w czasie rzeczywistym. Zostaw tę kartę otwartą.' : 'Analizuję dźwięk…'}</p>}
    {error && <p role="alert">{error}</p>}
    {result && <>
      <h3>Podgląd klipu</h3>
      <video ref={preview} src={result.url} controls playsInline aria-label="Podgląd klipu promocyjnego" style={{width: 'min(100%, 300px)', display: 'block', margin: '16px 0'}}/>
      <a href={result.url} download={`artuper-promo.${result.extension}`}>Pobierz klip ({result.extension.toUpperCase()})</a>
    </>}
  </section>;
}
