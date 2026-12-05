import {memo, useId, type CSSProperties} from 'react';
import type {JourneyStep} from './ReleaseJourney';
import './stage-signal.css';

const patterns: Record<JourneyStep, {pulse: number; ripple: number}> = {
  project: {pulse: 0.6, ripple: 1.8},
  track: {pulse: 1.7, ripple: 2.8},
  direction: {pulse: 2.9, ripple: 2},
  outreach: {pulse: 4.3, ripple: 1.6},
  campaign: {pulse: 5.2, ripple: 2.6},
  video: {pulse: 6.4, ripple: 3.3},
  review: {pulse: 7.6, ripple: 1.9},
};

const sampleCount = 44;
const left = 38;
const spacing = 7.55;

function StageSignal({step}: {step: JourneyStep}) {
  const id = useId();
  const {pulse, ripple} = patterns[step];
  const grid = id + '-grid';
  const fade = id + '-fade';
  const glow = id + '-glow';
  const trace = id + '-trace';
  const samples = Array.from({length: sampleCount}, (_, index) => {
    const time = index / (sampleCount - 1);
    const envelope = Math.sin(time * Math.PI) ** 1.3;
    const primary = Math.abs(Math.sin(index * 0.29 + pulse));
    const secondary = Math.abs(Math.sin(index * ripple - pulse));
    const amplitude = 5 + envelope * (20 + 55 * primary * secondary);
    return {x: left + index * spacing, amplitude, index};
  });
  const wave = [0, 0.62, 1.2].map((difference, line) => Array.from({length: 90}, (_, index) => {
    const time = index / 89;
    const envelope = Math.sin(time * Math.PI) ** 1.15;
    const phase = time * Math.PI * 6 + pulse + difference;
    const y = 116 + envelope * (Math.sin(phase) * (20 - line * 4) + Math.cos(phase * 2.15) * 5);
    return (index === 0 ? 'M' : 'L') + (left + time * (sampleCount - 1) * spacing).toFixed(2) + ' ' + y.toFixed(2);
  }).join(' '));

  return <div className="stage-signal" aria-hidden="true">
    <svg viewBox="0 0 400 232" focusable="false">
      <defs>
        <pattern id={grid} width="18" height="18" patternUnits="userSpaceOnUse">
          <path d="M18 0H0V18" fill="none" stroke="currentColor" strokeOpacity=".2" strokeWidth=".45"/>
        </pattern>
        <linearGradient id={fade} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0" stopColor="white" stopOpacity="0"/>
          <stop offset=".18" stopColor="white"/>
          <stop offset=".82" stopColor="white"/>
          <stop offset="1" stopColor="white" stopOpacity="0"/>
        </linearGradient>
        <radialGradient id={glow}>
          <stop stopColor="currentColor" stopOpacity=".23"/>
          <stop offset="1" stopColor="currentColor" stopOpacity="0"/>
        </radialGradient>
        <linearGradient id={trace} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop stopColor="currentColor" stopOpacity=".2"/>
          <stop offset=".48" stopColor="#f4fffe"/>
          <stop offset="1" stopColor="currentColor"/>
        </linearGradient>
        <mask id={id + '-mask'}><rect width="400" height="232" fill={'url(#' + fade + ')'}/></mask>
      </defs>
      <ellipse cx="198" cy="116" rx="195" ry="113" fill={'url(#' + glow + ')'}/>
      <g mask={'url(#' + id + '-mask)'}>
        <rect x="22" y="24" width="356" height="184" rx="24" fill={'url(#' + grid + ')'}/>
        <rect x="22.5" y="24.5" width="355" height="183" rx="23.5" fill="none" stroke="currentColor" strokeOpacity=".24"/>
        <path d="M22 116H378M200 25V207" stroke="currentColor" strokeOpacity=".24" strokeDasharray="3 5"/>
        {samples.map(({x, amplitude, index}) => <line key={index} className="stage-signal-bar"
          style={{'--signal-delay': (index * 12) + 'ms'} as CSSProperties}
          x1={x} y1={116 - amplitude} x2={x} y2={116 + amplitude}
          stroke="currentColor" strokeWidth="2" strokeOpacity={0.14 + amplitude / 230} strokeLinecap="round"/>)}
      </g>
      <g fill="none" strokeLinecap="round">
        <path d={wave[2]} stroke="currentColor" strokeOpacity=".18" strokeWidth="1.1"/>
        <path d={wave[1]} stroke="currentColor" strokeOpacity=".33" strokeWidth="1.4"/>
        <path className="stage-signal-trace" d={wave[0]} pathLength="1" stroke={'url(#' + trace + ')'} strokeWidth="2.2"/>
      </g>
      <g className="stage-signal-nodes" fill="currentColor">
        <circle cx="368" cy="116" r="3"/>
        <circle cx="200" cy="25" r="2" opacity=".72"/>
        <circle cx="38" cy="116" r="2" opacity=".7"/>
        <circle cx="200" cy="207" r="2" opacity=".55"/>
      </g>
    </svg>
  </div>;
}

export default memo(StageSignal);
