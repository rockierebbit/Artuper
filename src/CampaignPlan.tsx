import {useState} from 'react';
import type {ReleaseProjectSettings} from './releaseProjects';

type Channel = 'Meta' | 'YouTube';
type Clip = {start: number; end: number};
export type CreativeSelection = {variant: 'A' | 'B'; hook: string; cta: string; clip: Clip | null};
type CampaignProps = {
  artist: string;
  filename: string;
  channel: Channel;
  budget: number;
  clip?: Clip | null;
  style?: string;
  bpm?: number | null;
  bpmConfirmed?: boolean;
  onSelectCreative?: (selection: CreativeSelection) => void;
  settings?: ReleaseProjectSettings['campaign'];
  onSettingsChange?: (settings: ReleaseProjectSettings['campaign']) => void;
};

const money = new Intl.NumberFormat('en-PL', {style: 'currency', currency: 'PLN'});
const channels = {
  Meta: {placement: 'Instagram Reels / Stories', audience: 'people who engage with releases and DJ content'},
  YouTube: {placement: 'YouTube Shorts', audience: 'viewers of artist uploads, DJ sets and mixes'},
} satisfies Record<Channel, {placement: string; audience: string}>;
const goals = {
  listen: {name: 'Drive listens', button: 'Listen to the track', metric: 'cost per release-page visit'},
  follow: {name: 'Grow followers', button: 'Follow for the next release', metric: 'attributed follows or, if unavailable, profile visits'},
  presave: {name: 'Drive pre-saves', button: 'Pre-save the track', metric: 'cost per confirmed pre-save or, if unavailable, pre-save page visits'},
} as const;
type Goal = keyof typeof goals;

function trackTime(seconds: number) {
  const tenths = Math.round(seconds * 10);
  return Math.floor(tenths / 600) + ':' + ((tenths % 600) / 10).toFixed(1).padStart(4, '0');
}

function editorTime(seconds: number) {
  return Number(seconds.toFixed(1)) + ' s';
}

export default function CampaignPlan({artist, filename, channel, budget, clip, style, bpm, bpmConfirmed, onSelectCreative, settings: savedSettings, onSettingsChange}: CampaignProps) {
  const [localSettings, setLocalSettings] = useState<ReleaseProjectSettings['campaign']>({goal: 'listen', market: '', destination: ''});
  const settings = savedSettings ?? localSettings;
  const updateSettings = onSettingsChange ?? setLocalSettings;
  const {goal, market, destination} = settings;
  const [copyStatus, setCopyStatus] = useState('');
  const objective = goals[goal];
  const platform = channels[channel];
  const cleanFilename = filename.replace(/\.[^.]+$/, '').trim();
  const title = cleanFilename.replace(/^.+?\s+[-–—]\s+/, '') || filename;
  const verifiedStyle = style?.trim();
  const tempo = bpm ? bpm + ' BPM (' + (bpmConfirmed ? 'confirmed' : 'estimated') + ')' : '';
  const position = [verifiedStyle, tempo].filter(Boolean).join(' · ');
  const range = clip && Number.isFinite(clip.start) && Number.isFinite(clip.end) && clip.end > clip.start ? clip : null;
  const duration = range ? range.end - range.start : 15;
  const hookEnd = Math.min(2, duration / 3);
  const ctaStart = duration - Math.min(2, duration / 3);
  const totalCents = Math.round(budget * 100);
  const firstCents = Math.ceil(totalCents / 2);
  const testBudget = [firstCents, totalCents - firstCents].map(cents => money.format(cents / 100));
  const audience = (market.trim() || 'Start in one market with listener activity') + ' · ' + platform.audience +
    (verifiedStyle ? ' related to ' + verifiedStyle : ' related to your release');
  const trackRange = range ? trackTime(range.start) + '–' + trackTime(range.end) : 'Select a promotional clip in Your release';
  const creatives = [
    {variant: 'A' as const, name: 'A · Music first', hook: 'Sound on', opener: 'Open on a tight moving shot. Put “Sound on” on screen from frame one.'},
    {variant: 'B' as const, name: 'B · Artist first', hook: 'New from ' + artist, opener: 'Open on an artist close-up or cover detail with “New from ' + artist + '” on screen.'},
  ].map((creative, index) => ({
    ...creative,
    budget: testBudget[index],
    scenes: [
      {time: '0–' + editorTime(hookEnd), action: creative.opener},
      {time: editorTime(hookEnd) + '–' + editorTime(ctaStart), action: 'Switch to an audio-reactive shot on the first strong accent. Show “' + title + '” and the artist name.'},
      {time: editorTime(ctaStart) + '–' + editorTime(duration), action: 'Hold the artwork and show “' + objective.button + '”.'},
    ],
    caption: creative.hook + ' — “' + title + '” by ' + artist + '. ' + objective.button + '.' +
      (destination.trim() ? '\n' + destination.trim() : ''),
  }));
  const measurement = 'Compare ' + objective.metric + '. Use the same audience, clip, dates and destination for both versions.';

  async function copyBrief() {
    const brief = [
      title + ' · ' + artist,
      'Channel: ' + channel + ' · ' + platform.placement,
      'Goal: ' + objective.name,
      ...(position ? ['Track profile: ' + position] : []),
      'Source audio: ' + trackRange,
      'Audience: ' + audience,
      'Budget: ' + money.format(budget),
      'Measurement: ' + measurement,
      ...creatives.flatMap(creative => [
        '',
        creative.name + ' · ' + creative.budget,
        ...creative.scenes.map(scene => scene.time + ' — ' + scene.action),
        creative.caption,
      ]),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(brief);
      setCopyStatus('Campaign brief copied.');
    } catch {
      setCopyStatus('Clipboard unavailable. You can select and copy the plan.');
    }
  }

  return <div>
    <h3>{title} · {artist}</h3>
    <p>{channel} · {platform.placement} · Vertical 9:16{position ? ' · ' + position : ''}</p>
    <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))', gap: 12}}>
      <label>Campaign goal<select value={goal} onChange={event => {
        updateSettings({...settings, goal: event.target.value as Goal});
        setCopyStatus('');
      }}>
        {Object.entries(goals).map(([id, entry]) => <option key={id} value={id}>{entry.name}</option>)}
      </select></label>
      <label>Market<input value={market} placeholder="e.g. Poland" onChange={event => {
        updateSettings({...settings, market: event.target.value});
        setCopyStatus('');
      }}/></label>
      <label>Destination link<input type="url" value={destination} placeholder="Release, profile or pre-save link" onChange={event => {
        updateSettings({...settings, destination: event.target.value});
        setCopyStatus('');
      }}/></label>
    </div>
    <dl>
      <dt>Track excerpt</dt>
      <dd>{trackRange}{range ? ' · ' + editorTime(duration) : ' · timing below uses a 15 s example'}</dd>
      <dt>Audience to test</dt>
      <dd>{audience}</dd>
      <dt>Test budget · {money.format(budget)}</dt>
      <dd>{totalCents ? 'Split the budget as evenly as possible across the two hooks.' : 'Use both variants for a creative review. Set a budget for a paid test.'}</dd>
    </dl>
    {!verifiedStyle && <p><a href="#confirmed-track-profile">Confirm the track’s style to refine the audience</a></p>}
    <h4>Creative A/B test</h4>
    <p>{measurement}</p>
    <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: 12}}>
      {creatives.map(creative => <article key={creative.name} style={{
        padding: 18,
        border: '1px solid #ffffff20',
        borderRadius: 16,
        background: '#181321',
        minWidth: 0,
      }}>
        <h4 style={{margin: 0}}>{creative.name} · {creative.budget}</h4>
        <ol style={{paddingInlineStart: 24}}>
          {creative.scenes.map(scene => <li key={scene.time} style={{marginBlock: 8}}>
            <strong>{scene.time}</strong> · {scene.action}
          </li>)}
        </ol>
        <p style={{whiteSpace: 'pre-wrap'}}>{creative.caption}</p>
        {onSelectCreative && <button type="button" onClick={() => onSelectCreative({
          variant: creative.variant, hook: creative.hook, cta: objective.button, clip: range,
        })}>Use variant {creative.variant} in Video Studio</button>}
      </article>)}
    </div>
    {!onSelectCreative && <p><a href="#video-studio">Open the video studio</a></p>}
    <button type="button" onClick={() => void copyBrief()}>Copy campaign brief</button>
    {copyStatus && <p role="status">{copyStatus}</p>}
  </div>;
}
