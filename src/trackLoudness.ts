const LOUDNESS_OFFSET = -0.691;
const ABSOLUTE_GATE_ENERGY = 10 ** ((-70 - LOUDNESS_OFFSET) / 10);
const RELATIVE_GATE_RATIO = 0.1;
const HOPS_PER_BLOCK = 4;
const SURROUND_WEIGHT = 1.41;

// AudioBuffer has no channel metadata. Use the speaker layouts defined by Web Audio.
const SPEAKER_LAYOUT_WEIGHTS: Partial<Record<number, readonly number[]>> = {
  1: [1],
  2: [1, 1],
  4: [1, 1, SURROUND_WEIGHT, SURROUND_WEIGHT],
  6: [1, 1, 1, 0, SURROUND_WEIGHT, SURROUND_WEIGHT],
};

function kWeightingFilters(sampleRate: number) {
  // Bilinear transforms reproduce the BS.1770 K-weighting stages at the input rate.
  const shelfFrequency = 1681.974450955533;
  const shelfQ = 0.7071752369554196;
  const shelfGain = 10 ** (3.999843853973347 / 20);
  const shelfMidGain = shelfGain ** 0.4996667741545416;
  const shelfTangent = Math.tan(Math.PI * shelfFrequency / sampleRate);
  const shelfSquared = shelfTangent ** 2;
  const shelfDenominator = 1 + shelfTangent / shelfQ + shelfSquared;

  const highPassFrequency = 38.13547087602444;
  const highPassQ = 0.5003270373238773;
  const highPassTangent = Math.tan(Math.PI * highPassFrequency / sampleRate);
  const highPassSquared = highPassTangent ** 2;
  const highPassDenominator = 1 + highPassTangent / highPassQ + highPassSquared;

  return {
    shelfB0: (shelfGain + shelfMidGain * shelfTangent / shelfQ + shelfSquared) / shelfDenominator,
    shelfB1: 2 * (shelfSquared - shelfGain) / shelfDenominator,
    shelfB2: (shelfGain - shelfMidGain * shelfTangent / shelfQ + shelfSquared) / shelfDenominator,
    shelfA1: 2 * (shelfSquared - 1) / shelfDenominator,
    shelfA2: (1 - shelfTangent / shelfQ + shelfSquared) / shelfDenominator,
    highPassA1: 2 * (highPassSquared - 1) / highPassDenominator,
    highPassA2: (1 - highPassTangent / highPassQ + highPassSquared) / highPassDenominator,
  };
}

function meanAboveGate(energies: Float64Array, threshold: number): number | null {
  let total = 0;
  let count = 0;
  for (const energy of energies) {
    if (energy <= threshold) continue;
    total += energy;
    count += 1;
  }
  return count ? total / count : null;
}

/** Integrated loudness in LUFS, using the ITU-R BS.1770 absolute and relative gates. */
export function analyzeIntegratedLoudness(audio: AudioBuffer): number | null {
  const weights = SPEAKER_LAYOUT_WEIGHTS[audio.numberOfChannels];
  if (!weights || !Number.isFinite(audio.sampleRate) || audio.sampleRate < 8000) return null;

  const framesPerHop = audio.sampleRate / 10;
  let hopCount = Math.floor(audio.length / framesPerHop);
  if (Math.round((hopCount + 1) * framesPerHop) <= audio.length) hopCount += 1;
  if (hopCount < HOPS_PER_BLOCK) return null;

  const {shelfB0, shelfB1, shelfB2, shelfA1, shelfA2, highPassA1, highPassA2} = kWeightingFilters(audio.sampleRate);
  const hopEnergies = new Float64Array(hopCount);

  for (const [channel, weight] of weights.entries()) {
    if (!weight) continue; // Exclude the LFE channel from the loudness sum.
    const samples = audio.getChannelData(channel);
    let shelfState1 = 0;
    let shelfState2 = 0;
    let highPassState1 = 0;
    let highPassState2 = 0;
    let frame = 0;

    for (let hop = 0; hop < hopCount; hop += 1) {
      const endFrame = Math.round((hop + 1) * framesPerHop);
      let sumSquares = 0;
      for (; frame < endFrame; frame += 1) {
        const input = samples[frame];
        const shelf = shelfB0 * input + shelfState1;
        shelfState1 = shelfB1 * input - shelfA1 * shelf + shelfState2;
        shelfState2 = shelfB2 * input - shelfA2 * shelf;

        const filtered = shelf + highPassState1;
        highPassState1 = -2 * shelf - highPassA1 * filtered + highPassState2;
        highPassState2 = shelf - highPassA2 * filtered;
        sumSquares += filtered * filtered;
      }
      if (!Number.isFinite(sumSquares)) return null;
      hopEnergies[hop] += weight * sumSquares;
    }
  }

  // A 400 ms block contains four 100 ms hops, with one hop between block starts.
  const blockEnergies = new Float64Array(hopCount - HOPS_PER_BLOCK + 1);
  for (let block = 0; block < blockEnergies.length; block += 1) {
    const startFrame = Math.round(block * framesPerHop);
    const endFrame = Math.round((block + HOPS_PER_BLOCK) * framesPerHop);
    const blockEnergy = hopEnergies[block] + hopEnergies[block + 1] + hopEnergies[block + 2] + hopEnergies[block + 3];
    blockEnergies[block] = blockEnergy / (endFrame - startFrame);
  }

  const absoluteMean = meanAboveGate(blockEnergies, ABSOLUTE_GATE_ENERGY);
  if (absoluteMean === null) return null;

  const relativeGate = Math.max(ABSOLUTE_GATE_ENERGY, RELATIVE_GATE_RATIO * absoluteMean);
  const gatedMean = meanAboveGate(blockEnergies, relativeGate);
  return gatedMean === null ? null : LOUDNESS_OFFSET + 10 * Math.log10(gatedMean);
}
