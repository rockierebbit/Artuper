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

const money = new Intl.NumberFormat('pl-PL', {style: 'currency', currency: 'PLN'});
const channels = {
  Meta: {placement: 'Instagram Reels / Stories', audience: 'osoby reagujące na nowe wydania i materiały DJ-skie'},
  YouTube: {placement: 'YouTube Shorts', audience: 'widzowie słuchający miksów, setów i utworów na kanałach artystów'},
} satisfies Record<Channel, {placement: string; audience: string}>;
const goals = {
  listen: {name: 'Więcej odsłuchów', button: 'Listen to the track', metric: 'koszt wejścia na stronę wydania'},
  follow: {name: 'Więcej obserwujących', button: 'Follow for the next release', metric: 'liczbę obserwacji z reklamy lub wejść na profil'},
  presave: {name: 'Więcej zapisów przed premierą', button: 'Pre-save the track', metric: 'koszt zapisu przed premierą lub liczbę wejść na stronę zapisu'},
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
  const tempo = bpm ? bpm + ' BPM (' + (bpmConfirmed ? 'potwierdzone' : 'szacunkowe') + ')' : '';
  const position = [verifiedStyle, tempo].filter(Boolean).join(' · ');
  const range = clip && Number.isFinite(clip.start) && Number.isFinite(clip.end) && clip.end > clip.start ? clip : null;
  const duration = range ? range.end - range.start : 15;
  const hookEnd = Math.min(2, duration / 3);
  const ctaStart = duration - Math.min(2, duration / 3);
  const totalCents = Math.round(budget * 100);
  const firstCents = Math.ceil(totalCents / 2);
  const testBudget = [firstCents, totalCents - firstCents].map(cents => money.format(cents / 100));
  const audience = (market.trim() || 'Zacznij od jednego rynku, na którym masz słuchaczy') + ' · ' + platform.audience +
    (verifiedStyle ? ' w stylu ' + verifiedStyle : '');
  const trackRange = range ? trackTime(range.start) + '–' + trackTime(range.end) : 'Wybierz fragment w kroku analizy dźwięku';
  const creatives = [
    {variant: 'A' as const, name: 'A · Najpierw muzyka', hook: 'Sound on', opener: 'Zacznij od ciasnego ujęcia w ruchu. Od pierwszej klatki pokaż napis „Sound on”.'},
    {variant: 'B' as const, name: 'B · Najpierw artysta', hook: 'New from ' + artist, opener: 'Zacznij od zbliżenia artysty lub detalu okładki z napisem „New from ' + artist + '”.'},
  ].map((creative, index) => ({
    ...creative,
    budget: testBudget[index],
    scenes: [
      {time: '0–' + editorTime(hookEnd), action: creative.opener},
      {time: editorTime(hookEnd) + '–' + editorTime(ctaStart), action: 'Na pierwszym mocnym akcencie przejdź do ujęcia reagującego na muzykę. Pokaż tytuł „' + title + '” i nazwę artysty.'},
      {time: editorTime(ctaStart) + '–' + editorTime(duration), action: 'Zatrzymaj okładkę na ekranie i dodaj napis „' + objective.button + '”.'},
    ],
    caption: creative.hook + ' — “' + title + '” by ' + artist + '. ' + objective.button + '.' +
      (destination.trim() ? '\n' + destination.trim() : ''),
  }));
  const measurement = 'Porównaj ' + objective.metric + '. Ustaw tę samą grupę odbiorców, fragment, daty i link dla obu wersji.';

  async function copyBrief() {
    const brief = [
      title + ' · ' + artist,
      'Kanał: ' + channel + ' · ' + platform.placement,
      'Cel: ' + objective.name,
      ...(position ? ['Profil utworu: ' + position] : []),
      'Fragment: ' + trackRange,
      'Odbiorcy: ' + audience,
      'Budżet: ' + money.format(budget),
      'Pomiar: ' + measurement,
      ...creatives.flatMap(creative => [
        '',
        creative.name + ' · ' + creative.budget,
        ...creative.scenes.map(scene => scene.time + ' — ' + scene.action),
        'Podpis reklamy (EN): ' + creative.caption,
      ]),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(brief);
      setCopyStatus('Plan kampanii skopiowany.');
    } catch {
      setCopyStatus('Nie udało się skopiować automatycznie. Możesz zaznaczyć tekst planu i skopiować go ręcznie.');
    }
  }

  return <div className="campaign-plan">
    <h3>{title} · {artist}</h3>
    <p>{channel} · {platform.placement} · Pionowo 9:16{position ? ' · ' + position : ''}</p>
    <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))', gap: 12}}>
      <label>Cel kampanii<select value={goal} onChange={event => {
        updateSettings({...settings, goal: event.target.value as Goal});
        setCopyStatus('');
      }}>
        {Object.entries(goals).map(([id, entry]) => <option key={id} value={id}>{entry.name}</option>)}
      </select></label>
      <label>Rynek<input value={market} placeholder="np. Polska" onChange={event => {
        updateSettings({...settings, market: event.target.value});
        setCopyStatus('');
      }}/></label>
      <label>Link docelowy<input type="url" value={destination} placeholder="Link do wydania, profilu lub zapisu" onChange={event => {
        updateSettings({...settings, destination: event.target.value});
        setCopyStatus('');
      }}/></label>
    </div>
    <dl>
      <dt>Fragment utworu</dt>
      <dd>{trackRange}{range ? ' · ' + editorTime(duration) : ' · poniżej przykład dla 15 s'}</dd>
      <dt>Proponowani odbiorcy</dt>
      <dd>{audience}</dd>
      <dt>Budżet testowy · {money.format(budget)}</dt>
      <dd>{totalCents ? 'Podziel budżet możliwie równo między oba otwarcia filmu.' : 'Możesz porównać obie wersje bez wydatków. Ustal budżet, jeśli planujesz płatny test.'}</dd>
    </dl>
    {!verifiedStyle && <p><a href="#confirmed-track-profile">Potwierdź styl utworu, aby doprecyzować odbiorców</a></p>}
    <h4>Dwa warianty do porównania</h4>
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
        <p>{creative.opener}</p>
        <details>
          <summary>Przebieg filmu i podpis</summary>
          <ol style={{paddingInlineStart: 24}}>
            {creative.scenes.map(scene => <li key={scene.time} style={{marginBlock: 8}}>
              <strong>{scene.time}</strong> · {scene.action}
            </li>)}
          </ol>
          <p style={{whiteSpace: 'pre-wrap'}}><strong>Podpis reklamy (EN)</strong><br/>{creative.caption}</p>
        </details>
        {onSelectCreative && <button type="button" onClick={() => onSelectCreative({
          variant: creative.variant, hook: creative.hook, cta: objective.button, clip: range,
        })}>Otwórz wariant {creative.variant} w studiu wideo</button>}
      </article>)}
    </div>
    {!onSelectCreative && <p><a href="#video-studio">Otwórz studio wideo</a></p>}
    <button type="button" onClick={() => void copyBrief()}>Skopiuj plan kampanii</button>
    {copyStatus && <p role="status">{copyStatus}</p>}
  </div>;
}
