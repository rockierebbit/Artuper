import {useEffect, useRef, type ReactNode} from 'react';
import StageSignal from './StageSignal';

export type Direction = 'outreach' | 'ads' | 'both';
export type JourneyStep = 'project' | 'track' | 'direction' | 'outreach' | 'campaign' | 'video' | 'review';

const stages: Record<JourneyStep, {hash: string; label: string; title: string; question: string; lead: string}> = {
  project: {hash: 'release-projects', label: 'Project', title: 'Your release', question: 'Which track are you working on?', lead: 'Open a saved project or add an audio file to start a new release.'},
  track: {hash: 'track', label: 'Track and clip', title: 'Analyse your track', question: 'Which few seconds capture the sound of your track?', lead: 'Check the tempo, key and loudness, then preview and adjust a clip.'},
  direction: {hash: 'promotion-path', label: 'Promotion goal', title: 'Choose your promotion path', question: 'Who do you want to reach with this track?', lead: 'You can come back and change your goal. Your work on either path stays with the project.'},
  outreach: {hash: 'outreach', label: 'Outreach', title: 'Find labels, playlists and DJs', question: 'Who is a good fit for your track?', lead: 'Search by style, check the source and contact route, then draft a pitch or a short Instagram message.'},
  campaign: {hash: 'campaign', label: 'Campaign', title: 'Plan your ad campaign', question: 'What should listeners do after watching the clip?', lead: 'Choose a channel, goal and budget. The plan gives you two opening hooks to compare.'},
  video: {hash: 'video-studio', label: 'Video', title: 'Make a vertical video', question: 'What will catch a listener’s attention in the first few seconds?', lead: 'Use your selected clip or an ad variant. Artuper renders the preview in this browser.'},
  review: {hash: 'release-review', label: 'Review', title: 'Review your release', question: 'What’s ready, and what still needs work?', lead: 'Check your materials and save any changes so you can pick up where you left off.'},
};

const firstSteps: JourneyStep[] = ['project', 'track', 'direction'];

export function stepFromHash(hash: string): JourneyStep {
  if (hash === '#confirmed-track-profile') return 'track';
  return (Object.keys(stages) as JourneyStep[]).find(step => '#' + stages[step].hash === hash) ?? 'project';
}

export function hashForStep(step: JourneyStep) {
  return '#' + stages[step].hash;
}

export function journeyPath(direction: Direction | undefined, current: JourneyStep): JourneyStep[] {
  const wantsOutreach = direction === 'outreach' || direction === 'both' || current === 'outreach';
  const wantsAds = direction === 'ads' || direction === 'both' || current === 'campaign' || current === 'video';
  return [
    ...firstSteps,
    ...(wantsOutreach ? ['outreach' as const] : []),
    ...(wantsAds ? ['campaign' as const, 'video' as const] : []),
    ...(wantsOutreach || wantsAds || current === 'review' ? ['review' as const] : []),
  ];
}

const directions = [
  {id: 'outreach', title: 'Labels, playlists and DJs', body: 'Find submission links and DJ profiles, draft messages, and track your shortlist.', mark: '↗'},
  {id: 'ads', title: 'Ads and video', body: 'Plan a two-variant ad test and make a vertical clip with your music.', mark: '▶'},
  {id: 'both', title: 'Both paths', body: 'Prepare submissions, an ad campaign, and a video for this release.', mark: '＋'},
] as const;

export function PromotionDirection({value, onChange}: {value?: Direction; onChange: (value: Direction) => void}) {
  return <fieldset className="workflow-choices">
    <legend className="sr-only">Promotion goal</legend>
    {directions.map(option => <label key={option.id} className="workflow-choice" data-checked={option.id === value}>
      <input type="radio" name="promotion-direction" value={option.id} checked={option.id === value} onChange={() => onChange(option.id)}/>
      <span className="workflow-choice-icon" aria-hidden="true">{option.mark}</span>
      <span><strong>{option.title}</strong><small>{option.body}</small></span>
    </label>)}
  </fieldset>;
}

type Props = {
  step: JourneyStep;
  path: JourneyStep[];
  hasTrack: boolean;
  hasClip: boolean;
  busy: boolean;
  title: string;
  saveAction?: ReactNode;
  demoAction?: ReactNode;
  completed: Partial<Record<JourneyStep, boolean>>;
  onStep: (step: JourneyStep) => void;
  children: ReactNode;
};

export default function ReleaseJourney({
  step, path, hasTrack, hasClip, busy, title, saveAction, demoAction, completed, onStep, children,
}: Props) {
  const current = stages[step];
  const activeIndex = path.indexOf(step);
  const next = path[activeIndex + 1];
  const back = path[activeIndex - 1];
  const header = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(step);
  useEffect(() => {
    if (previousStep.current === step) return;
    previousStep.current = step;
    header.current?.focus({preventScroll: true});
    window.scrollTo({top: 0, behavior: 'instant'});
  }, [step]);

  const cannotContinue = busy || (step === 'project' && !hasTrack) || (step === 'track' && !hasClip) || !next;
  const nextLabel = next === 'track' ? 'Continue to track analysis'
    : next === 'direction' ? 'Choose a promotion goal'
    : next === 'outreach' ? 'Prepare submissions'
    : next === 'campaign' ? 'Plan your campaign'
    : next === 'video' ? 'Continue to video'
    : 'Review your release';

  return <main className="workspace">
    <header className="workspace-header">
      <button type="button" className="workspace-brand" onClick={() => onStep('project')} aria-label="Artuper, back to your project">artuper<span>.</span></button>
      <span className="workspace-title">{title || 'Release studio'}</span>
      {!path.includes('outreach') && <button type="button" className="workspace-button-secondary" onClick={() => onStep('outreach')}>Browse outreach</button>}
      {demoAction}
      {saveAction && <div className="workspace-actions">{saveAction}</div>}
    </header>
    <nav className="workflow-nav" aria-label="Release workflow">
      <ol className="workflow-steps">
        {path.map((item, index) => <li key={item}>
          <button type="button" className="workflow-step" aria-current={item === step ? 'step' : undefined}
            data-complete={completed[item] ? 'true' : undefined}
            disabled={busy || (item !== 'project' && item !== 'outreach' && !hasTrack)} onClick={() => onStep(item)}>
            <span className="step-number">{index + 1}</span>
            <span className="step-label">{stages[item].label}</span>
            {completed[item] && <span className="step-status" aria-label="complete">✓</span>}
          </button>
        </li>)}
      </ol>
      <progress className="workflow-progress" aria-label="Current step" value={activeIndex + 1} max={path.length}/>
    </nav>
    <article className="workflow-card" data-step={step} aria-labelledby="workflow-title">
      <div className="workflow-heading" key={step}>
        <p className="workflow-kicker">Step {activeIndex + 1} of {path.length}</p>
        <h1 id="workflow-title" tabIndex={-1} ref={header}>{current.title}</h1>
        <p className="workflow-question">{current.question}</p>
        <p>{current.lead}</p>
        <StageSignal step={step}/>
      </div>
      <div className="workflow-content">{children}</div>
      <footer className="workflow-footer">
        {step === 'project' && !hasTrack && !busy && <p>Add a WAV or MP3 to start track analysis.</p>}
        {step === 'direction' && !next && <p>Choose a path to see the next steps.</p>}
        <div className="workflow-actions">
          {back && <button type="button" className="workflow-back" disabled={busy} onClick={() => onStep(back)}>Back</button>}
          {step === 'track' && !hasClip && <button type="button" className="workflow-back" disabled={busy} onClick={() => onStep('direction')}>Skip analysis for now</button>}
          {step === 'review'
            ? <button type="button" className="workflow-next" onClick={() => onStep('project')}>Back to project</button>
            : <button type="button" className="workflow-next" disabled={cannotContinue} onClick={() => next && onStep(next)}>{nextLabel}</button>}
        </div>
      </footer>
    </article>
  </main>;
}
