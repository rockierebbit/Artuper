export type TempoCandidate = {bpm: number; correlation: number};
export type TempoEstimate = {
  bpm: number | null;
  confidence: number;
  tempoCandidates: TempoCandidate[];
  tempoAmbiguous: boolean;
};

const empty = (): TempoEstimate => ({bpm:null, confidence:0, tempoCandidates:[], tempoAmbiguous:false});

/**
 * Autocorrelation of onset strengths from distinct, rhythmically active windows.
 * The fastest strongly supported pulse wins over a near-identical subharmonic;
 * competing half/double-tempo interpretations remain visible to the artist.
 * Correlation is a signal statistic, not a probability.
 */
export function estimateTempoFromOnsets(onsets: readonly number[], rate: number): TempoEstimate {
  if (!Number.isFinite(rate) || rate <= 0 || onsets.length < rate * 8) return empty();
  const windowSize = Math.min(onsets.length, Math.round(rate * 24));
  const count = Math.min(7, Math.max(1, Math.ceil(onsets.length / windowSize)));
  const windows: Float64Array[] = [];
  for (let k=0;k<count;k++) {
    const start = count === 1 ? 0 : Math.round((onsets.length-windowSize)*k/(count-1));
    const values = onsets.slice(start,start+windowSize);
    const mean = values.reduce((a,b)=>a+b,0)/values.length;
    const power = values.reduce((a,b)=>a+(b-mean)**2,0)/values.length;
    if (power < 1e-8) continue;
    windows.push(Float64Array.from(values, v=>v-mean));
  }
  if (!windows.length) return empty();
  function correlation(segment: Float64Array, lag: number) {
    const whole=Math.floor(lag), fraction=lag-whole;
    let xy=0,xx=0,yy=0;
    for(let i=whole+1;i<segment.length;i++){
      const x=segment[i],y=(1-fraction)*segment[i-whole]+fraction*segment[i-whole-1];
      xy+=x*y;xx+=x*x;yy+=y*y;
    }
    return xx>0&&yy>0 ? xy/Math.sqrt(xx*yy) : 0;
  }
  const scores: TempoCandidate[]=[];
  for(let bpm=55;bpm<=220;bpm++){
    const values=windows.map(segment=>correlation(segment,60*rate/bpm)).sort((a,b)=>b-a);
    const median=values[Math.floor(values.length/2)];
    // Preserve recurring rhythm even if a break/downshift affects one excerpt.
    const bestSupported=values[1]??values[0];
    scores.push({bpm,correlation:Math.max(0,0.6*bestSupported+0.4*median)});
  }
  const peaks=scores.filter((candidate,i)=>candidate.correlation>=0.25
    && candidate.correlation>=(scores[i-1]?.correlation??-1)
    && candidate.correlation>=(scores[i+1]?.correlation??-1))
    .sort((a,b)=>b.correlation-a.correlation||b.bpm-a.bpm);
  if(!peaks.length)return empty();
  let primary=peaks[0];
  const octave=(a:number,b:number)=>Math.abs(a/b-2)<0.035 || Math.abs(b/a-2)<0.035;
  // A strong second pulse at twice the rate indicates the faster beat; retain the
  // slower interpretation for tracks with ambiguous meter.
  const faster=peaks.filter(p=>p.bpm>primary.bpm&&octave(p.bpm,primary.bpm)&&p.correlation>=primary.correlation-0.065)
    .sort((a,b)=>b.correlation-a.correlation)[0];
  if(faster)primary=faster;
  const alternatives=peaks.filter(p=>Math.abs(p.bpm-primary.bpm)>4&&p.correlation>=Math.max(0.25,primary.correlation-0.12));
  const tempoCandidates=[primary,...alternatives.slice(0,3)];
  return {bpm:primary.bpm,confidence:primary.correlation,tempoCandidates,tempoAmbiguous:alternatives.some(p=>octave(p.bpm,primary.bpm))};
}

export function estimateTempo(samples: Float32Array, sampleRate: number): TempoEstimate {
  const stride=16, hop=Math.max(1,Math.round(sampleRate/stride/100)),rate=sampleRate/(stride*hop);
  const alpha=1-Math.exp(-2*Math.PI*140*stride/sampleRate);
  const envelope:number[]=[];
  let filtered=0,power=0;
  for(let i=0,count=0;i<samples.length;i+=stride){
    filtered+=alpha*(samples[i]-filtered); power+=filtered*filtered;
    if(++count===hop){envelope.push(Math.log1p(100*Math.sqrt(power/hop)));count=0;power=0;}
  }
  return estimateTempoFromOnsets(envelope.map((v,i)=>Math.max(0,v-envelope[Math.max(0,i-2)])),rate);
}
