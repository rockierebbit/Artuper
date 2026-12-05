import {useEffect, useRef, type ReactNode} from 'react';
import StageSignal from './StageSignal';

export type Direction = 'outreach' | 'ads' | 'both';
export type JourneyStep = 'project' | 'track' | 'direction' | 'outreach' | 'campaign' | 'video' | 'review';

const stages: Record<JourneyStep, {hash: string; label: string; title: string; question: string; lead: string}> = {
  project: {hash: 'release-projects', label: 'Projekt', title: 'Twoje wydanie', question: 'Nad którym utworem pracujemy?', lead: 'Otwórz zapisany projekt albo dodaj plik audio i przygotuj nowe wydanie.'},
  track: {hash: 'track', label: 'Utwór i klip', title: 'Wybierz fragment', question: 'Które sekundy najlepiej pokazują charakter utworu?', lead: 'Odsłuchaj propozycje, ustaw początek i koniec klipu, a w razie potrzeby popraw gatunek lub tempo.'},
  direction: {hash: 'promotion-path', label: 'Cel promocji', title: 'Wybierz ścieżkę', question: 'Do kogo chcesz dotrzeć z tym utworem?', lead: 'Możesz wrócić tutaj i zmienić cel. Ustawienia obu ścieżek zostaną w projekcie.'},
  outreach: {hash: 'outreach', label: 'Zgłoszenia', title: 'Zgłoszenia do labeli i playlist', question: 'Kto faktycznie przyjmuje taki materiał?', lead: 'Najpierw sprawdź zasady zgłoszeń. Potem zapisz cel na liście i przygotuj wiadomość.'},
  campaign: {hash: 'campaign', label: 'Kampania', title: 'Zaplanuj reklamę', question: 'Co ma zrobić słuchacz po obejrzeniu klipu?', lead: 'Wybierz kanał, cel i budżet. Plan pokaże dwa różne otwarcia reklamy do porównania.'},
  video: {hash: 'video-studio', label: 'Wideo', title: 'Przygotuj pionowy klip', question: 'Co ma zatrzymać słuchacza w pierwszych sekundach?', lead: 'Użyj fragmentu z analizy albo wariantu z kampanii. Renderujesz podgląd w tej przeglądarce.'},
  review: {hash: 'release-review', label: 'Podsumowanie', title: 'Podsumowanie wydania', question: 'Co jest gotowe przed kolejnym krokiem?', lead: 'Sprawdź materiały wybranej ścieżki i zapisz zmiany, żeby wrócić do nich później.'},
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
  {id: 'outreach', title: 'Labele i playlisty', body: 'Znajdź właściwy formularz, przygotuj pitch i prowadź listę zgłoszeń.', mark: '↗'},
  {id: 'ads', title: 'Reklama i wideo', body: 'Zaplanuj test dwóch reklam i zmontuj pionowy klip z muzyką.', mark: '▶'},
  {id: 'both', title: 'Obie ścieżki', body: 'Przejdź od zgłoszeń do planu kampanii i klipu wideo.', mark: '＋'},
] as const;

export function PromotionDirection({value, onChange}: {value?: Direction; onChange: (value: Direction) => void}) {
  return <fieldset className="workflow-choices">
    <legend className="sr-only">Cel promocji</legend>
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
  completed: Partial<Record<JourneyStep, boolean>>;
  onStep: (step: JourneyStep) => void;
  children: ReactNode;
};

export default function ReleaseJourney({
  step, path, hasTrack, hasClip, busy, title, saveAction, completed, onStep, children,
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
  const nextLabel = next === 'track' ? 'Przejdź do analizy'
    : next === 'direction' ? 'Wybierz cel promocji'
    : next === 'outreach' ? 'Przygotuj zgłoszenia'
    : next === 'campaign' ? 'Zaplanuj kampanię'
    : next === 'video' ? 'Przejdź do wideo'
    : 'Zobacz podsumowanie';

  return <main className="workspace">
    <header className="workspace-header">
      <button type="button" className="workspace-brand" onClick={() => onStep('project')} aria-label="Artuper, wróć do projektu">artuper<span>.</span></button>
      <span className="workspace-title">{title || 'Studio wydawnicze'}</span>
      {saveAction && <div className="workspace-actions">{saveAction}</div>}
    </header>
    <nav className="workflow-nav" aria-label="Etapy przygotowania wydania">
      <ol className="workflow-steps">
        {path.map((item, index) => <li key={item}>
          <button type="button" className="workflow-step" aria-current={item === step ? 'step' : undefined}
            data-complete={completed[item] ? 'true' : undefined}
            disabled={busy || (item !== 'project' && !hasTrack)} onClick={() => onStep(item)}>
            <span className="step-number">{index + 1}</span>
            <span className="step-label">{stages[item].label}</span>
            {completed[item] && <span className="step-status" aria-label="gotowe">✓</span>}
          </button>
        </li>)}
      </ol>
      <progress className="workflow-progress" aria-label="Aktualny etap" value={activeIndex + 1} max={path.length}/>
    </nav>
    <article className="workflow-card" data-step={step} aria-labelledby="workflow-title">
      <div className="workflow-heading" key={step}>
        <p className="workflow-kicker">Krok {activeIndex + 1} z {path.length}</p>
        <h1 id="workflow-title" tabIndex={-1} ref={header}>{current.title}</h1>
        <p className="workflow-question">{current.question}</p>
        <p>{current.lead}</p>
        <StageSignal step={step}/>
      </div>
      <div className="workflow-content">{children}</div>
      <footer className="workflow-footer">
        {step === 'project' && !hasTrack && !busy && <p>Dodaj plik WAV lub MP3, aby odblokować analizę.</p>}
        {step === 'direction' && !next && <p>Wybierz jedną z kart, aby zobaczyć kolejne etapy.</p>}
        <div className="workflow-actions">
          {back && <button type="button" className="workflow-back" disabled={busy} onClick={() => onStep(back)}>Wstecz</button>}
          {step === 'track' && !hasClip && <button type="button" className="workflow-back" disabled={busy} onClick={() => onStep('direction')}>Pomiń analizę na razie</button>}
          {step === 'review'
            ? <button type="button" className="workflow-next" onClick={() => onStep('project')}>Wróć do projektu</button>
            : <button type="button" className="workflow-next" disabled={cannotContinue} onClick={() => next && onStep(next)}>{nextLabel}</button>}
        </div>
      </footer>
    </article>
  </main>;
}
