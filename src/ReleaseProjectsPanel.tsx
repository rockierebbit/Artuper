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
  return new Intl.DateTimeFormat('en-GB', {dateStyle: 'medium', timeZone: 'UTC'}).format(date);
}

export default function ReleaseProjectsPanel({
  projects, activeId, name, setName, releaseDate, setReleaseDate,
  hasTrack, dirty, busy, status, onSave, onOpen, onNew,
}: Props) {
  const hasSavedChanges = activeId !== null && !dirty;
  const saveLabel = activeId ? 'Save changes' : 'Save project';

  return <section aria-labelledby="release-projects">
    <h2 id="release-projects">Release projects</h2>
    <p>Save your track, selected clip and campaign settings so you can pick up where you left off in this browser.</p>
    <div className="studio-item-grid studio-item-grid--projects">
      <div className="studio-item-card studio-item-card--project-editor">
        <h3>{activeId ? 'Current project' : 'New release'}</h3>
        <label>Project name<input value={name} onChange={event => setName(event.target.value)} placeholder="e.g. Solar Flare" maxLength={120} disabled={busy}/></label>
        <label>Release date <small>(optional)</small><input type="date" value={releaseDate} onChange={event => setReleaseDate(event.target.value)} disabled={busy}/></label>
        <button type="button" className="workspace-button-primary" onClick={onSave} disabled={busy || !hasTrack || hasSavedChanges}>{saveLabel}</button>
        {!busy && <p><small>{hasTrack
          ? hasSavedChanges ? 'Changes saved.' : 'You have unsaved changes.'
          : 'Add an audio file in this step to save the project.'}</small></p>}
        {(busy || status) && <p role="status">{status || 'Loading projects…'}</p>}
      </div>
      <div>
        <h3>Saved projects</h3>
        <button type="button" className="workspace-button-secondary" onClick={onNew} disabled={busy}>Start a new project</button>
        {projects.length === 0 ? <p><small>Your release will appear here after you save it.</small></p>
          : <ul className="studio-project-list">
            {projects.map(project => {
              const isOpen = project.id === activeId;
              return <li key={project.id} aria-current={isOpen ? 'true' : undefined}
                className={'studio-item-card studio-item-card--project' + (isOpen ? ' studio-item-card--active' : '')}>
                <strong>{project.title}</strong>
                <small className="studio-card-meta">{project.filename}{project.settings.releaseDate && <> · <time dateTime={project.settings.releaseDate}>{formattedDate(project.settings.releaseDate)}</time></>}</small>
                {isOpen ? <small className="studio-card-status">Open</small>
                  : <button type="button" onClick={() => onOpen(project.id)} className="workspace-button-secondary" disabled={busy} aria-label={'Open project ' + project.title}>Open project</button>}
              </li>;
            })}
          </ul>}
      </div>
    </div>
  </section>;
}
