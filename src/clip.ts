export function encodeWavClip(audio: AudioBuffer, start: number, end: number) {
  const rate = audio.sampleRate;
  const from = Math.max(0, Math.min(audio.length, Math.round(start * rate)));
  const to = Math.max(from, Math.min(audio.length, Math.round(end * rate)));
  if (to === from) throw new Error('Choose a clip that contains audio.');

  const channels = audio.numberOfChannels;
  const blockSize = channels * 2;
  const dataLength = (to - from) * blockSize;
  const output = new ArrayBuffer(44 + dataLength);
  const view = new DataView(output);
  const writeText = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeText(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeText(8, 'WAVE');
  writeText(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * blockSize, true);
  view.setUint16(32, blockSize, true);
  view.setUint16(34, 16, true);
  writeText(36, 'data');
  view.setUint32(40, dataLength, true);

  const samples = Array.from({length: channels}, (_, channel) => audio.getChannelData(channel));
  let offset = 44;
  for (let frame = from; frame < to; frame++) {
    for (const channel of samples) {
      const sample = Math.max(-1, Math.min(1, channel[frame]));
      view.setInt16(offset, Math.round(sample * (sample < 0 ? 32768 : 32767)), true);
      offset += 2;
    }
  }
  return output;
}
