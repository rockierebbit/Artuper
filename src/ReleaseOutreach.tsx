import {useEffect, useState} from 'react';
import {trackFingerprint} from './trackIdentity';

const stages = ['To check', 'Ready', 'Submitted', 'Replied', 'Passed'] as const;
type Stage = typeof stages[number];
type Kind = 'Label' | 'Playlist';

type Target = {
  id: string;
  name: string;
  kind: Kind;
  url: string;
  stage: Stage;
  notes: string;
};

type Source = {
  name: string;
  kind: Kind;
  url: string;
  evidence: string;
  guidance: string;
};

const spotify: Source = {
  name: 'Spotify editorial pitch',
  kind: 'Playlist',
  url: 'https://artists.spotify.com/',
  evidence: 'https://support.spotify.com/us/artists/article/pitching-music-and-videos-to-playlist-editors/',
  guidance: 'After your distributor delivers the release, open Music → Upcoming and select an unreleased track. Submit at least seven days before release for your followers’ Release Radar.',
};

const progressiveBreaksLabels: Source[] = [
  {
    name: 'Morphosis Records',
    kind: 'Label',
    url: 'https://www.morphosisrecords.com/',
    evidence: 'https://morphosis.bandcamp.com/album/dreams',
    guidance: 'The label asks for melodic Progressive Breaks and unreleased tracks. Its demos section lists a private SoundCloud link or a 320 kbps MP3 uploader, plus a short bio and contact details.',
  },
  {
    name: 'Pro B Tech Music',
    kind: 'Label',
    url: 'https://probtechmusic.com/ar-and-demos/',
    evidence: 'https://inflyteapp.com/r/ihl196',
    guidance: 'The label lists Progressive Breaks among its styles. Send a private streaming link and a short note explaining the fit. Follow the form’s current instructions.',
  },
];

function webUrl(value: string) {
  try {
    const url = new URL(value.trim());
    return /^(https?):$/.test(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}

function readTargets(prefix: string): Target[] {
  if (!prefix) return [];
  return Object.keys(localStorage).filter(key => key.startsWith(prefix)).flatMap(key => {
    try {
      const data: Target = JSON.parse(localStorage.getItem(key) ?? '');
      const url = webUrl(data.url);
      if (!data.name?.trim() || (data.kind !== 'Label' && data.kind !== 'Playlist') || !stages.includes(data.stage) || !url) return [];
      return [{...data, id: key.slice(prefix.length), url}];
    } catch {
      return [];
    }
  }).sort((a, b) => a.name.localeCompare(b.name));
}

function timestamp(seconds: number) {
  const whole = Math.max(0, Math.round(seconds));
  return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0');
}

function makePitch(target: Target, title: string, artist: string, style: string, listening: string, clip?: {start: number; end: number} | null) {
  const credit = artist ? ' by ' + artist : '';
  const sound = style ? ' · ' + style : '';
  const cue = clip ? ' Start at ' + timestamp(clip.start) + ' for a short preview.' : '';
  const link = listening ? '\nListen: ' + listening : '';
  const release = '“' + title + '”' + credit + sound + '.';
  return target.kind === 'Label'
    ? 'Hi ' + target.name + ' team,\n\nI’d like to share ' + release + cue + link + '\n\nThanks for listening.' + (artist ? '\n' + artist : '')
    : 'I’d like to share ' + release + cue + link + '\n\nThanks for considering it.';
}

export default function ReleaseOutreach({file, artist, style, clip}: {
  file: File;
  artist: string;
  style?: string;
  clip?: {start: number; end: number} | null;
}) {
  const [prefix, setPrefix] = useState('');
  const [ready, setReady] = useState(false);
  const [targets, setTargets] = useState<Target[]>([]);
  const [kind, setKind] = useState<Kind>('Label');
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [listening, setListening] = useState('');
  const [editing, setEditing] = useState<Target | null>(null);
  const [pitch, setPitch] = useState<{id: string; text: string} | null>(null);
  const [removed, setRemoved] = useState<Target | null>(null);
  const [status, setStatus] = useState('');
  const cleanName = file.name.replace(/\.[^.]+$/, '');
  const title = cleanName.replace(/^.+?\s+[-–—]\s+/, '') || cleanName;
  const styleTerm = style?.trim() ?? '';
  const sources = [...(/progressive[ -]+break/i.test(styleTerm) ? progressiveBreaksLabels : []), spotify];
  const catalogue = 'https://www.discogs.com/search/?type=release' + (styleTerm ? '&style=' + encodeURIComponent(styleTerm) : '');

  useEffect(() => {
    let active = true;
    let storageKey = '';
    function sync(event: StorageEvent) {
      if (!active || !storageKey || (event.key !== null && !event.key.startsWith(storageKey))) return;
      try { setTargets(readTargets(storageKey)); }
      catch { setStatus('Could not reload the saved targets.'); }
    }
    async function restore() {
      try {
        const fingerprint = await trackFingerprint(file);
        if (!active) return;
        if (!fingerprint) throw new Error('Track identifier unavailable');
        storageKey = 'artuper.outreach.' + fingerprint + '.';
        setTargets(readTargets(storageKey));
        setPrefix(storageKey);
      } catch {
        if (active) setStatus('Browser storage is unavailable. Targets can be kept for this session.');
      } finally {
        if (active) setReady(true);
      }
    }
    void restore();
    window.addEventListener('storage', sync);
    return () => {
      active = false;
      window.removeEventListener('storage', sync);
    };
  }, [file]);

  function writeTarget(target: Target) {
    setTargets(previous => [...previous.filter(item => item.id !== target.id), target].sort((a, b) => a.name.localeCompare(b.name)));
    try {
      if (!prefix) throw new Error('Browser storage unavailable');
      localStorage.setItem(prefix + target.id, JSON.stringify(target));
      setStatus('Saved on this device.');
    } catch {
      setStatus('Kept for this session. Could not save to browser storage.');
    }
  }

  function addTarget(draft: Pick<Target, 'name' | 'url' | 'kind' | 'notes'>) {
    const validUrl = webUrl(draft.url);
    if (!draft.name.trim() || !validUrl || !ready) {
      setStatus('Enter a name and a valid web link.');
      return false;
    }
    if (targets.some(item => item.kind === draft.kind && item.name.toLowerCase() === draft.name.trim().toLowerCase() && item.url === validUrl)) {
      setStatus('This target is already on your shortlist.');
      return false;
    }
    writeTarget({...draft, name: draft.name.trim(), url: validUrl, stage: 'To check', id: crypto.randomUUID()});
    return true;
  }

  function removeTarget(target: Target) {
    try {
      if (prefix) localStorage.removeItem(prefix + target.id);
      setTargets(previous => previous.filter(item => item.id !== target.id));
      setRemoved(target);
      if (pitch?.id === target.id) setPitch(null);
      if (editing?.id === target.id) setEditing(null);
      setStatus('Target removed from your shortlist.');
    } catch {
      setStatus('Could not remove the saved target.');
    }
  }

  async function copyDraft() {
    if (!pitch) return;
    try {
      await navigator.clipboard.writeText(pitch.text);
      setStatus('Pitch copied.');
    } catch {
      setStatus('Clipboard unavailable. Select and copy the pitch text.');
    }
  }

  return <section aria-labelledby="outreach">
    <h2 id="outreach">Labels &amp; Playlists</h2>
    <p>{title}{styleTerm ? ' · ' + styleTerm : ''}</p>
    <h3>Find a target</h3>
    <p><a href={catalogue} target="_blank" rel="noreferrer">Browse {styleTerm || 'release'} credits on Discogs</a> to find labels behind similar records. Look up their demo instructions before submitting.</p>
    <small>Submission links checked 5 Dec 2026.</small>
    {sources.map(source => <article key={source.name}>
      <h4>{source.name}</h4>
      <p>{source.guidance}</p>
      <p><a href={source.url} target="_blank" rel="noreferrer">{source.kind === 'Label' ? 'Official demo instructions' : 'Open Spotify for Artists'}</a> · <a href={source.evidence} target="_blank" rel="noreferrer">{source.kind === 'Label' ? 'Catalogue or label profile' : 'Spotify pitch guide'}</a></p>
      <button type="button" disabled={!ready || targets.some(target => target.name === source.name && target.url === source.url)} onClick={() =>
        addTarget({name: source.name, kind: source.kind, url: source.url, notes: source.guidance})}>
        {targets.some(target => target.name === source.name && target.url === source.url) ? 'On your shortlist' : 'Add ' + source.name}
      </button>
    </article>)}
    <p><a href="https://play.soundplate.com/" target="_blank" rel="noreferrer">Browse independent playlist submissions on Soundplate</a>. <a href="https://soundplate.com/unlock-codes-on-soundplate/" target="_blank" rel="noreferrer">Check its submission and follow rules</a> before connecting a Spotify account.</p>
    <details>
      <summary>Add another target</summary>
      <form onSubmit={event => {
        event.preventDefault();
        if (addTarget({name, url, kind, notes: ''})) {
          setName('');
          setUrl('');
        }
      }}>
        <label>Target type<select value={kind} onChange={event => setKind(event.target.value as Kind)}><option>Label</option><option>Playlist</option></select></label>
        <label>Target name<input value={name} onChange={event => setName(event.target.value)} required maxLength={120}/></label>
        <label>Submission or contact link<input type="url" value={url} onChange={event => setUrl(event.target.value)} required maxLength={2000}/></label>
        <button disabled={!ready}>Add target</button>
      </form>
    </details>
    <h3>Your shortlist</h3>
    {!ready ? <p>Loading saved targets…</p> : targets.length === 0 && <p>Add a target above to start tracking submissions.</p>}
    {targets.length > 0 && <>
      <label>Listening link for pitch drafts<input type="url" value={listening} onChange={event => setListening(event.target.value)} placeholder="Private stream or release link" /></label>
      {targets.map(target => <article key={target.id} className="outreach-target">
        <h4>{target.name}</h4>
        <p>{target.kind} · <a href={target.url} target="_blank" rel="noreferrer">Open contact route</a></p>
        <label>Stage for {target.name}<select value={target.stage} onChange={event => writeTarget({...target, stage: event.target.value as Stage})}>
          {stages.map(stage => <option key={stage}>{stage}</option>)}
        </select></label>
        {target.notes && <p>{target.notes}</p>}
        <button type="button" onClick={() => {
          const stream = webUrl(listening);
          if (listening.trim() && !stream) { setStatus('Enter a valid listening link or leave it blank.'); return; }
          setPitch({id: target.id, text: makePitch(target, title, artist.trim(), styleTerm, stream, clip)});
          setStatus('');
        }}>Draft pitch for {target.name}</button>
        {pitch?.id === target.id && <>
          <label>Pitch draft<textarea rows={5} value={pitch.text} onChange={event => setPitch({id: target.id, text: event.target.value})}/></label>
          <button type="button" onClick={() => void copyDraft()}>Copy pitch</button>
        </>}
        <button type="button" onClick={() => setEditing({...target})}>Edit {target.name}</button>
        {editing?.id === target.id && <form onSubmit={event => {
          event.preventDefault();
          const validUrl = webUrl(editing.url);
          if (!validUrl) { setStatus('Enter a valid web link.'); return; }
          writeTarget({...editing, name: editing.name.trim(), url: validUrl, stage: target.stage});
          setEditing(null);
        }}>
          <label>Edit target name<input required value={editing.name} maxLength={120} onChange={event => setEditing({...editing, name: event.target.value})}/></label>
          <label>Edit submission link<input type="url" required value={editing.url} maxLength={2000} onChange={event => setEditing({...editing, url: event.target.value})}/></label>
          <label>Notes<textarea value={editing.notes} maxLength={2000} rows={3} onChange={event => setEditing({...editing, notes: event.target.value})}/></label>
          <button disabled={!editing.name.trim()}>Save edits</button>
          <button type="button" onClick={() => setEditing(null)}>Cancel edit</button>
          <button type="button" onClick={() => removeTarget(target)}>Remove target from shortlist</button>
        </form>}
      </article>)}
    </>}
    {status && <p role="status">{status}</p>}
    {removed && <button type="button" onClick={() => { writeTarget(removed); setRemoved(null); }}>Restore removed target</button>}
    <small>Shortlists and statuses are stored in this browser.</small>
  </section>;
}
