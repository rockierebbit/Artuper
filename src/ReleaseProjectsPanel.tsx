import type {CSSProperties} from 'react';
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

const layout: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 290px), 1fr))',
  gap: '24px',
  alignItems: 'start',
};

const card: CSSProperties = {
  background: '#181321',
  borderRadius: '12px',
  padding: '12px',
  overflowWrap: 'anywhere',
};

const secondaryButton: CSSProperties = {background: '#181321', color: 'var(--accent)'};

function formattedDate(value: string) {
  const date = new Date(value + 'T12:00:00Z');
  if (!Number.isFinite(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {dateStyle: 'medium', timeZone: 'UTC'}).format(date);
}

export default function ReleaseProjectsPanel({
  projects, activeId, name, setName, releaseDate, setReleaseDate,
  hasTrack, dirty, busy, status, onSave, onOpen, onNew,
}: Props) {
  const hasSavedChanges = activeId !== null && !dirty;
  const saveLabel = activeId ? 'Save changes' : 'Save release project';

  return <section aria-labelledby="release-projects">
    <h2 id="release-projects">Release projects</h2>
    <p>Save your track, selected clip and campaign settings together. Projects stay in this browser.</p>
    <div style={layout}>
      <div>
        <h3 style={{margin: 0}}>{activeId ? 'Current project' : 'New release'}</h3>
        <label>Project name<input value={name} onChange={event => setName(event.target.value)} placeholder="e.g. Solar Flare" maxLength={120} disabled={busy}/></label>
        <label>Release date <small>(optional)</small><input type="date" value={releaseDate} onChange={event => setReleaseDate(event.target.value)} disabled={busy}/></label>
        <button type="button" onClick={onSave} disabled={busy || !hasTrack || hasSavedChanges}>{saveLabel}</button>
        {!busy && <p><small>{hasTrack
          ? hasSavedChanges ? 'All project changes saved.' : 'Unsaved project changes.'
          : 'Select an audio file in Your release to save a project.'}</small></p>}
        {(busy || status) && <p role="status">{status || 'Working with this project…'}</p>}
      </div>
      <div>
        <h3 style={{margin: 0}}>Saved projects</h3>
        <button type="button" style={secondaryButton} onClick={onNew} disabled={busy}>Start a new project</button>
        {projects.length === 0 ? <p><small>Saved releases will appear here.</small></p>
          : <ul style={{listStyle: 'none', margin: '12px 0 0', padding: 0, display: 'grid', gap: '8px'}}>
            {projects.map(project => {
              const isOpen = project.id === activeId;
              return <li key={project.id} aria-current={isOpen ? 'true' : undefined} style={{
                ...card,
                border: isOpen ? '1px solid var(--accent)' : '1px solid #ffffff25',
              }}>
                <strong>{project.title}</strong>
                <small style={{display: 'block'}}>{project.filename}{project.settings.releaseDate && <> · <time dateTime={project.settings.releaseDate}>{formattedDate(project.settings.releaseDate)}</time></>}</small>
                {isOpen ? <small>Open</small>
                  : <button type="button" onClick={() => onOpen(project.id)} style={secondaryButton} disabled={busy} aria-label={'Open project ' + project.title}>Open project</button>}
              </li>;
            })}
          </ul>}
      </div>
    </div>
  </section>;
}
