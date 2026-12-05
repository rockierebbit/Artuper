import type {AudioReport} from './audio';

export type ReleaseProjectSettings = {
  artist: string;
  budget: string;
  channel: 'Meta' | 'YouTube';
  releaseDate: string;
  clip: {start: number; end: number; score: number} | null;
  draft: boolean;
  analysis?: AudioReport | null;
  direction?: 'outreach' | 'ads' | 'both';
  campaign: {
    goal: 'listen' | 'follow' | 'presave';
    market: string;
    destination: string;
  };
};

export type ReleaseProject = {
  id: string;
  title: string;
  filename: string;
  updatedAt: number;
  settings: ReleaseProjectSettings;
};

const databaseName = 'artuper-release-projects';
const projectStore = 'projects';
const audioStore = 'audio';
const lastProjectKey = 'artuper.releaseProjects.lastActive';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    let blocked = false;
    request.onupgradeneeded = () => {
      request.result.createObjectStore(projectStore, {keyPath: 'id'});
      request.result.createObjectStore(audioStore);
    };
    request.onerror = () => reject(request.error ?? new Error('Could not open release storage.'));
    request.onblocked = () => {
      blocked = true;
      reject(new Error('Release storage is busy in another tab.'));
    };
    request.onsuccess = () => {
      const db = request.result;
      if (blocked) {
        db.close();
        return;
      }
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}

async function transact<T>(
  stores: string[],
  mode: IDBTransactionMode,
  operation: (transaction: IDBTransaction, setResult: (value: T) => void, abort: (reason: Error) => void) => void,
): Promise<T> {
  const db = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(stores, mode);
      let result: T;
      let failure: unknown;
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () => reject(failure ?? transaction.error ?? new Error('Release storage operation was canceled.'));
      function abort(reason: unknown) {
        failure = reason;
        transaction.abort();
      }
      try {
        operation(transaction, value => { result = value; }, abort);
      } catch (reason) {
        abort(reason);
      }
    });
  } finally {
    db.close();
  }
}

export function listReleaseProjects(): Promise<ReleaseProject[]> {
  return transact<ReleaseProject[]>([projectStore], 'readonly', (transaction, setResult) => {
    const request = transaction.objectStore(projectStore).getAll();
    request.onsuccess = () => {
      const projects: ReleaseProject[] = request.result;
      setResult(projects.sort((a, b) => b.updatedAt - a.updatedAt || a.title.localeCompare(b.title)));
    };
  });
}

export function loadReleaseProject(id: string): Promise<{project: ReleaseProject; file: File} | null> {
  return transact<{project: ReleaseProject; file: File} | null>([projectStore, audioStore], 'readonly', (transaction, setResult) => {
    const projectRequest = transaction.objectStore(projectStore).get(id);
    const audioRequest = transaction.objectStore(audioStore).get(id);
    // Both requests share the same transaction, so the file and settings come from one snapshot.
    audioRequest.onsuccess = () => {
      const project: ReleaseProject | undefined = projectRequest.result;
      const audio: unknown = audioRequest.result;
      if (!project || !(audio instanceof Blob)) {
        setResult(null);
        return;
      }
      const file = audio instanceof File ? audio : new File([audio], project.filename, {type: audio.type});
      setResult({project, file});
    };
  });
}

export function saveReleaseProject(project: ReleaseProject, file?: File): Promise<void> {
  return transact<void>([projectStore, audioStore], 'readwrite', (transaction, setResult, abort) => {
    const projects = transaction.objectStore(projectStore);
    const audio = transaction.objectStore(audioStore);
    setResult(undefined);
    if (file) {
      audio.put(file, project.id);
      projects.put(project);
      return;
    }

    const existing = audio.getKey(project.id);
    existing.onsuccess = () => {
      if (existing.result === undefined) {
        abort(new Error('Select an audio file before saving this project.'));
        return;
      }
      projects.put(project);
    };
  });
}

export function readLastReleaseProject(): string | null {
  try {
    return localStorage.getItem(lastProjectKey) || null;
  } catch {
    return null;
  }
}

export function rememberLastReleaseProject(id: string | null): void {
  try {
    if (id) localStorage.setItem(lastProjectKey, id);
    else localStorage.removeItem(lastProjectKey);
  } catch {
    // The project remains available through IndexedDB.
  }
}
