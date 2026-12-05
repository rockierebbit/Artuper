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

const money = new Intl.NumberFormat('en', {style: 'currency', currency: 'PLN'});
const channels = {
  Meta: {placement: 'Instagram Reels / Stories', audience: 'people who engage with new releases and DJ content'},
  YouTube: {placement: 'YouTube Shorts', audience: 'viewers who listen to mixes, DJ sets, and tracks on artist channels'},
} satisfies Record<Channel, {placement: string; audience: string}>;
const goals = {
  listen: {name: 'More streams', button: 'Listen to the track', metric: 'cost per visit to the release page'},
  follow: {name: 'More followers', button: 'Follow for the next release', metric: 'follows from the ads or visits to your profile'},
  presave: {name: 'More pre-saves', button: 'Pre-save the track', metric: 'cost per pre-save or visits to the pre-save page'},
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
  const audience = (market.trim() || 'Start with one market where you already have listeners') + ' · ' + platform.audience +
    (verifiedStyle ? ' in ' + verifiedStyle : '');
  const trackRange = range ? trackTime(range.start) + '–' + trackTime(range.end) : 'Choose an excerpt in the Track and clip step';
  const creatives = [
    {variant: 'A' as const, name: 'A · Music first', hook: 'Sound on', opener: 'Open with a tight shot in motion. Show “Sound on” from the first frame.'},
    {variant: 'B' as const, name: 'B · Artist first', hook: 'New from ' + artist, opener: 'Open with a close-up of the artist or a detail from the cover art. Show “New from ' + artist + '”.'},
  ].map((creative, index) => ({
    ...creative,
    budget: testBudget[index],
    scenes: [
      {time: '0–' + editorTime(hookEnd), action: creative.opener},
      {time: editorTime(hookEnd) + '–' + editorTime(ctaStart), action: 'Cut to an audio-reactive shot on the first strong beat. Show the track title “' + title + '” and the artist’s name.'},
      {time: editorTime(ctaStart) + '–' + editorTime(duration), action: 'Hold on the cover art and show “' + objective.button + '”.'},
    ],
    caption: creative.hook + ' — “' + title + '” by ' + artist + '. ' + objective.button + '.' +
      (destination.trim() ? '\n' + destination.trim() : ''),
  }));
  const measurement = 'Compare ' + objective.metric + '. Use the same audience, track excerpt, dates, and link for both versions.';

  async function copyBrief() {
    const brief = [
      title + ' · ' + artist,
      'Channel: ' + channel + ' · ' + platform.placement,
      'Goal: ' + objective.name,
      ...(position ? ['Track profile: ' + position] : []),
      'Excerpt: ' + trackRange,
      'Audience: ' + audience,
      'Budget: ' + money.format(budget),
      'Measurement: ' + measurement,
      ...creatives.flatMap(creative => [
        '',
        creative.name + ' · ' + creative.budget,
        ...creative.scenes.map(scene => scene.time + ' — ' + scene.action),
        'Ad caption: ' + creative.caption,
      ]),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(brief);
      setCopyStatus('Campaign plan copied.');
    } catch {
      setCopyStatus('We couldn’t copy the plan automatically. Select the text to copy it manually.');
    }
  }

  return <div className="campaign-plan">
    <h3>{title} · {artist}</h3>
    <p>{channel} · {platform.placement} · Vertical 9:16{position ? ' · ' + position : ''}</p>
    <div className="studio-item-grid studio-item-grid--settings">
      <label>Campaign goal<select value={goal} onChange={event => {
        updateSettings({...settings, goal: event.target.value as Goal});
        setCopyStatus('');
      }}>
        {Object.entries(goals).map(([id, entry]) => <option key={id} value={id}>{entry.name}</option>)}
      </select></label>
      <label>Market<input value={market} placeholder="e.g. United States" onChange={event => {
        updateSettings({...settings, market: event.target.value});
        setCopyStatus('');
      }}/></label>
      <label>Destination link<input type="url" value={destination} placeholder="Release, profile, or pre-save link" onChange={event => {
        updateSettings({...settings, destination: event.target.value});
        setCopyStatus('');
      }}/></label>
    </div>
    <dl>
      <dt>Track excerpt</dt>
      <dd>{trackRange}{range ? ' · ' + editorTime(duration) : ' · 15-second example below'}</dd>
      <dt>Suggested audience</dt>
      <dd>{audience}</dd>
      <dt>Test budget · {money.format(budget)}</dt>
      <dd>{totalCents ? 'Split the budget as evenly as possible between the two openings.' : 'You can compare both versions for free. Set a budget if you want to run a paid test.'}</dd>
    </dl>
    {!verifiedStyle && <p><a href="#confirmed-track-profile">Confirm the track’s style to refine your audience</a></p>}
    <h4>Two versions to compare</h4>
    <p>{measurement}</p>
    <div className="studio-item-grid studio-item-grid--creatives">
      {creatives.map(creative => <article key={creative.name} data-variant={creative.variant} className="studio-item-card studio-item-card--creative">
        <h4>{creative.name} · {creative.budget}</h4>
        <p>{creative.opener}</p>
        <details>
          <summary>Storyboard and caption</summary>
          <ol className="studio-scene-list">
            {creative.scenes.map(scene => <li key={scene.time}>
              <strong>{scene.time}</strong> · {scene.action}
            </li>)}
          </ol>
          <p className="studio-caption"><strong>Ad caption</strong><br/>{creative.caption}</p>
        </details>
        {onSelectCreative && <button type="button" className="workspace-button-primary" onClick={() => onSelectCreative({
          variant: creative.variant, hook: creative.hook, cta: objective.button, clip: range,
        })}>Open version {creative.variant} in Video Studio</button>}
      </article>)}
    </div>
    {!onSelectCreative && <p><a href="#video-studio">Open Video Studio</a></p>}
    <button type="button" className="workspace-button-secondary" onClick={() => void copyBrief()}>Copy campaign plan</button>
    {copyStatus && <p role="status">{copyStatus}</p>}
  </div>;
}
