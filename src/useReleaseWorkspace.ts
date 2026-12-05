import {useCallback, useEffect, useState} from 'react';
import {
  listReleaseProjects, loadReleaseProject, readLastReleaseProject, rememberLastReleaseProject, saveReleaseProject,
  type ReleaseProject, type ReleaseProjectSettings,
} from './releaseProjects';

type Workspace = {
  file: File | null;
  title: string;
  project: ReleaseProject | null;
  settings: ReleaseProjectSettings;
  revision: number;
};

function blankWorkspace(revision: number): Workspace {
  return {
    file: null, title: '', project: null, revision,
    settings: {
      artist: '', budget: '0', channel: 'Meta', releaseDate: '', clip: null, draft: false, analysis: null,
      campaign: {goal: 'listen', market: '', destination: ''},
    },
  };
}

function withNewTrack(workspace: Workspace, file: File): Workspace {
  const filename = file.name.replace(/\.[^.]+$/, '');
  const parts = filename.match(/^(.+?)\s+[-–—]\s+(.+)$/);
  return {
    ...workspace,
    file,
    title: workspace.title || (parts?.[2] ?? filename).slice(0, 120),
    revision: workspace.revision + 1,
    settings: {...workspace.settings, artist: workspace.settings.artist || parts?.[1] || '', draft: false, clip: null, analysis: null},
  };
}

function loadWorkspace(previous: Workspace, project: ReleaseProject, file: File): Workspace {
  return {file, project, title: project.title, settings: project.settings, revision: previous.revision + 1};
}

export default function useReleaseWorkspace(restoreLegacyFile: () => Promise<File | null>) {
  const [workspace, setWorkspace] = useState(() => blankWorkspace(0));
  const [projects, setProjects] = useState<ReleaseProject[]>([]);
  const [busy, setBusy] = useState(true);
  const [status, setStatus] = useState('');
  const {file, project, title, settings} = workspace;
  const dirty = file !== null && (!project || title !== project.title || JSON.stringify(settings) !== JSON.stringify(project.settings));

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const saved = await listReleaseProjects();
        if (!active) return;
        setProjects(saved);
        const lastId = readLastReleaseProject();
        if (lastId && saved.some(value => value.id === lastId)) {
          const result = await loadReleaseProject(lastId);
          if (!active) return;
          if (result) {
            setWorkspace(current => loadWorkspace(current, result.project, result.file));
            setStatus('Last project reopened.');
            return;
          }
          setStatus('Could not reopen the last project. Choose a saved project below.');
        }
        if (!saved.length) {
          const legacy = await restoreLegacyFile();
          if (active && legacy) setWorkspace(current => withNewTrack(current, legacy));
        }
      } catch {
        if (active) setStatus('Could not read browser project storage.');
      } finally {
        if (active) setBusy(false);
      }
    }
    void init();
    return () => {active = false;};
  }, [restoreLegacyFile]);

  const updateSettings = useCallback((update: Partial<ReleaseProjectSettings>) => {
    setWorkspace(current => {
      if (Object.entries(update).every(([key, value]) => current.settings[key as keyof ReleaseProjectSettings] === value)) return current;
      return {...current, settings: {...current.settings, ...update}};
    });
  }, []);

  function setTitle(value: string) {
    setWorkspace(current => ({...current, title: value}));
  }

  function selectTrack(next: File | null) {
    if (!next || project || busy) return;
    if (file) {
      const previousFilename = file.name.replace(/\.[^.]+$/, '');
      const derivedTitle = previousFilename.replace(/^.+?\s+[-–—]\s+/, '').slice(0, 120);
      setWorkspace(current => withNewTrack(current.title === derivedTitle ? {...current, title: ''} : current, next));
    } else {
      setWorkspace(current => withNewTrack(current, next));
    }
    setStatus('');
  }

  async function save() {
    if (!file || busy || !dirty) return;
    const name = title.trim() || file.name.replace(/\.[^.]+$/, '') || file.name;
    setBusy(true);
    setStatus('Saving release project…');
    try {
      const snapshot: ReleaseProject = {
        id: project?.id ?? crypto.randomUUID(),
        filename: file.name,
        title: name,
        updatedAt: Date.now(),
        settings,
      };
      await saveReleaseProject(snapshot, project ? undefined : file);
      setProjects(current => [snapshot, ...current.filter(value => value.id !== snapshot.id)]);
      setWorkspace(current => ({...current, project: snapshot, title: current.title === title ? name : current.title}));
      rememberLastReleaseProject(snapshot.id);
      setStatus('Release project saved on this device.');
    } catch {
      setStatus('Could not save this project. Check available browser storage and try again.');
    } finally {
      setBusy(false);
    }
  }

  async function open(id: string) {
    if (busy || id === project?.id) return;
    if (dirty && !window.confirm('Open another project and leave unsaved changes behind?')) return;
    setBusy(true);
    setStatus('Opening project…');
    try {
      const result = await loadReleaseProject(id);
      if (!result) {
        setStatus('This project or its audio is missing from this browser.');
        return;
      }
      setWorkspace(current => loadWorkspace(current, result.project, result.file));
      rememberLastReleaseProject(id);
      setStatus('Release project opened.');
    } catch {
      setStatus('Could not open this project.');
    } finally {
      setBusy(false);
    }
  }

  function startNew() {
    if (busy) return;
    if (dirty && !window.confirm('Start a new project and leave unsaved changes behind?')) return;
    setWorkspace(current => blankWorkspace(current.revision + 1));
    rememberLastReleaseProject(null);
    setStatus('');
  }

  return {workspace, projects, dirty, busy, status, updateSettings, setTitle, selectTrack, save, open, startNew};
}
