import type {ReleaseProject} from './releaseProjects';

type Props = {
  projects: ReleaseProject[];
  activeId: string | null;
  name: string;
  setName: (name: string) => void;
  releaseDate: string;
  setReleaseDate: (date: string) => void;
  hasTrack: boolean;
  dirty: boolean;
  busy: boolean;
  status: string;
  onSave: () => void;
  onOpen: (id: string) => void;
  onNew: () => void;
};

function formattedDate(value: string) {
  const date = new Date(value + 'T12:00:00Z');
  if (!Number.isFinite(date.getTime())) return value;
  return new Intl.DateTimeFormat('pl-PL', {dateStyle: 'medium', timeZone: 'UTC'}).format(date);
}

export default function ReleaseProjectsPanel({
  projects, activeId, name, setName, releaseDate, setReleaseDate,
  hasTrack, dirty, busy, status, onSave, onOpen, onNew,
}: Props) {
  const hasSavedChanges = activeId !== null && !dirty;
  const saveLabel = activeId ? 'Zapisz zmiany' : 'Zapisz projekt';

  return <section aria-labelledby="release-projects">
    <h2 id="release-projects">Projekty wydawnicze</h2>
    <p>Zapisz utwór, wybrany fragment i ustawienia kampanii, by wrócić do nich w tej przeglądarce.</p>
    <div className="studio-item-grid studio-item-grid--projects">
      <div className="studio-item-card studio-item-card--project-editor">
        <h3>{activeId ? 'Otwarty projekt' : 'Nowe wydanie'}</h3>
        <label>Nazwa projektu<input value={name} onChange={event => setName(event.target.value)} placeholder="np. Solar Flare" maxLength={120} disabled={busy}/></label>
        <label>Data premiery <small>(opcjonalnie)</small><input type="date" value={releaseDate} onChange={event => setReleaseDate(event.target.value)} disabled={busy}/></label>
        <button type="button" className="workspace-button-primary" onClick={onSave} disabled={busy || !hasTrack || hasSavedChanges}>{saveLabel}</button>
        {!busy && <p><small>{hasTrack
          ? hasSavedChanges ? 'Zmiany zapisane.' : 'Masz niezapisane zmiany.'
          : 'Dodaj plik audio w tym kroku, aby zapisać projekt.'}</small></p>}
        {(busy || status) && <p role="status">{status || 'Wczytuję projekty…'}</p>}
      </div>
      <div>
        <h3>Zapisane projekty</h3>
        <button type="button" className="workspace-button-secondary" onClick={onNew} disabled={busy}>Rozpocznij nowy projekt</button>
        {projects.length === 0 ? <p><small>Po zapisaniu wydania pojawi się ono tutaj.</small></p>
          : <ul className="studio-project-list">
            {projects.map(project => {
              const isOpen = project.id === activeId;
              return <li key={project.id} aria-current={isOpen ? 'true' : undefined}
                className={'studio-item-card studio-item-card--project' + (isOpen ? ' studio-item-card--active' : '')}>
                <strong>{project.title}</strong>
                <small className="studio-card-meta">{project.filename}{project.settings.releaseDate && <> · <time dateTime={project.settings.releaseDate}>{formattedDate(project.settings.releaseDate)}</time></>}</small>
                {isOpen ? <small className="studio-card-status">Otwarty</small>
                  : <button type="button" onClick={() => onOpen(project.id)} className="workspace-button-secondary" disabled={busy} aria-label={'Otwórz projekt ' + project.title}>Otwórz projekt</button>}
              </li>;
            })}
          </ul>}
      </div>
    </div>
  </section>;
}
