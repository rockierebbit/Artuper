const major = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const minor = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const notes = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

function centered(values: number[]) {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return values.map(value => value - mean);
}

const templates = notes.flatMap((note, root) => [major, minor].map((profile, mode) => {
  const values = centered(notes.map((_, pitch) => profile[(pitch - root + 12) % 12]));
  const norm = Math.hypot(...values);
  return {name: note + (mode === 0 ? ' major' : ' minor'), values: values.map(value => value / norm)};
}));

/** All keys, for manual correction. On dense, bass-heavy tracks the estimate often
 * confuses major with minor, so the interface always asks the artist to check it. */
export const keyNames=templates.map(t=>t.name);

export function estimateTrackKey(audio: AudioBuffer) {
  const stride = Math.max(1, Math.floor(audio.sampleRate / 11025));
  const rate = audio.sampleRate / stride;
  const size = 4096;
  const span = size * stride;
  const frameCount = Math.min(72, Math.floor(audio.length / span));
  const unavailable = {key: null, keyMargin: 0};
  if (frameCount < 2) return unavailable;
  const window = Float64Array.from({length: size}, (_, index) => 0.5 - 0.5 * Math.cos(2 * Math.PI * index / (size - 1)));
  const firstNote = 36;
  const frequencyCoefficients = Array.from({length: 48}, (_, index) => {
    const frequency = 440 * 2 ** ((firstNote + index - 69) / 12);
    return 2 * Math.cos(2 * Math.PI * frequency / rate);
  });
  const channels = Array.from({length: Math.min(audio.numberOfChannels, 2)}, (_, index) => audio.getChannelData(index));
  const chroma = Array<number>(12).fill(0);
  const frame = new Float64Array(size);
  let usable = 0;
  for (let frameIndex = 0; frameIndex < frameCount; frameIndex++) {
    const start = Math.floor(frameIndex * (audio.length - span) / (frameCount - 1));
    const amplitudes = Array<number>(frequencyCoefficients.length).fill(0);
    for (const channel of channels) {
      for (let index = 0; index < size; index++) frame[index] = channel[start + index * stride] * window[index];
      frequencyCoefficients.forEach((coefficient, index) => {
        let last = 0;
        let older = 0;
        for (const sample of frame) {
          const next = sample + coefficient * last - older;
          older = last;
          last = next;
        }
        amplitudes[index] += Math.sqrt(Math.max(0, last * last + older * older - coefficient * last * older));
      });
    }
    const peak = Math.max(...amplitudes);
    const floor = [...amplitudes].sort((a, b) => a - b)[Math.floor(amplitudes.length / 2)];
    if (peak < 1 || peak < floor * 4) continue;

    // Keep distinct pitched peaks and give each selected part of the track a vote.
    const pitches = Array<number>(12).fill(0);
    amplitudes.forEach((amplitude, index) => {
      if (amplitude <= Math.max(floor * 2, amplitudes[index - 1] ?? 0, amplitudes[index + 1] ?? 0)) return;
      pitches[(firstNote + index) % 12] += (amplitude - floor * 2) * (index < 12 ? 1.15 : 1);
    });
    const weight = pitches.reduce((sum, value) => sum + value, 0);
    if (!weight) continue;
    usable++;
    pitches.forEach((pitch, index) => { chroma[index] += pitch / weight; });
  }
  if (usable < Math.max(2, Math.ceil(frameCount * 0.1))) return unavailable;
  const strongPitches = chroma.filter(pitch => pitch >= Math.max(...chroma) * 0.14);
  if (strongPitches.length < 3) return unavailable;
  const values = centered(chroma);
  const norm = Math.hypot(...values);
  if (!norm) return unavailable;
  const ranked = templates.map(template => ({
    name: template.name,
    score: values.reduce((sum, value, index) => sum + value * template.values[index], 0) / norm,
  })).sort((a, b) => b.score - a.score);
  const keyMargin = ranked[0].score - ranked[1].score;
  return ranked[0].score >= 0.46 ? {key: ranked[0].name, keyMargin} : unavailable;
}
