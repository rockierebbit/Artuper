import {useEffect, useState} from 'react';
import {trackFingerprint} from './trackIdentity';

const stages = ['To check', 'Ready', 'Submitted', 'Replied', 'Passed'] as const;
type Stage = typeof stages[number];
type Kind = 'Label' | 'Playlist';

const stageLabel: Record<Stage, string> = {
  'To check': 'To review',
  Ready: 'Ready to send',
  Submitted: 'Submitted',
  Replied: 'Reply received',
  Passed: 'Skipped',
};
const kindLabel: Record<Kind, string> = {Label: 'Label', Playlist: 'Playlist'};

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
  guidance: 'Once your distributor delivers the release, go to Music → Upcoming and select an unreleased track. Pitch at least seven days before release for your track to appear in your followers’ Release Radar.',
};

const progressiveBreaksLabels: Source[] = [
  {
    name: 'Morphosis Records',
    kind: 'Label',
    url: 'https://www.morphosisrecords.com/',
    evidence: 'https://morphosis.bandcamp.com/album/dreams',
    guidance: 'The label is looking for unreleased melodic progressive breaks. In the Demos section, share a private SoundCloud link or upload a 320 kbps MP3 using the form. Include a short bio and your contact details.',
  },
  {
    name: 'Pro B Tech Music',
    kind: 'Label',
    url: 'https://probtechmusic.com/ar-and-demos/',
    evidence: 'https://inflyteapp.com/r/ihl196',
    guidance: 'Progressive breaks is one of the label’s styles. Prepare a private listening link and briefly explain why your track fits the catalog. Check the latest instructions in the submission form.',
  },
];

function displayName(name: string) {
  return name === spotify.name ? 'Spotify editorial playlists' : name;
}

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
      catch { setStatus('We couldn’t load your saved list.'); }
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
        if (active) setStatus('Browser storage is unavailable. Your list will stay available while this tab is open.');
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
      setStatus('Saved in this browser.');
    } catch {
      setStatus('Your change is visible in this tab, but we couldn’t save it to the browser.');
    }
  }

  function addTarget(draft: Pick<Target, 'name' | 'url' | 'kind' | 'notes'>) {
    const validUrl = webUrl(draft.url);
    if (!draft.name.trim() || !validUrl || !ready) {
      setStatus('Enter a name and a valid link.');
      return false;
    }
    if (targets.some(item => item.kind === draft.kind && item.name.toLowerCase() === draft.name.trim().toLowerCase() && item.url === validUrl)) {
      setStatus('This contact is already on your list.');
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
      setStatus('Contact removed from your list.');
    } catch {
      setStatus('We couldn’t remove the contact.');
    }
  }

  async function copyDraft() {
    if (!pitch) return;
    try {
      await navigator.clipboard.writeText(pitch.text);
      setStatus('Pitch draft copied.');
    } catch {
      setStatus('We couldn’t copy the draft automatically. Select the text to copy it manually.');
    }
  }

  return <section className="release-outreach" aria-labelledby="outreach">
    <h2 id="outreach">Labels and playlists</h2>
    <p>{title}{styleTerm ? ' · ' + styleTerm : ''}</p>
    <h3>Verified submission links</h3>
    <p>Add a contact to your list, then draft your pitch. Submit it using the official form.</p>
    <small>Links checked on 5 December 2026.</small>
    <div className="studio-item-grid studio-item-grid--sources">
      {sources.map(source => {
        const included = targets.some(target => target.name === source.name && target.url === source.url);
        const addLabel = included ? 'On your list' : 'Add to list';
        return <article key={source.name} className={'studio-item-card studio-item-card--source' + (included ? ' studio-item-card--active' : '')}>
          <h4>{displayName(source.name)}</h4>
          <p>{source.guidance}</p>
          <p><a href={source.url} target="_blank" rel="noreferrer">{source.kind === 'Label' ? 'Official demo submission guidelines' : 'Open Spotify for Artists'}</a> · <a href={source.evidence} target="_blank" rel="noreferrer">{source.kind === 'Label' ? 'Label catalog or profile' : 'Spotify pitching guide'}</a></p>
          <button type="button" className="workspace-button-secondary" aria-label={addLabel + ': ' + displayName(source.name)} disabled={!ready || included} onClick={() =>
            addTarget({name: source.name, kind: source.kind, url: source.url, notes: source.guidance})}>{addLabel}</button>
        </article>;
      })}
    </div>
    <details>
      <summary>Where can I find more contacts?</summary>
      <p><a href={catalogue} target="_blank" rel="noreferrer">Browse releases{styleTerm ? ' in ' + styleTerm : ''} on Discogs</a> to see which labels release similar music. Check each label’s website for submission guidelines.</p>
      <p><a href="https://play.soundplate.com/" target="_blank" rel="noreferrer">Find independent playlist submissions on Soundplate</a>. Before connecting your Spotify account, <a href="https://soundplate.com/unlock-codes-on-soundplate/" target="_blank" rel="noreferrer">check the submission and follow policies</a>.</p>
    </details>
    <details>
      <summary>Add your own contact</summary>
      <form onSubmit={event => {
        event.preventDefault();
        if (addTarget({name, url, kind, notes: ''})) {
          setName('');
          setUrl('');
        }
      }}>
        <label>Contact type<select value={kind} onChange={event => setKind(event.target.value as Kind)}>
          <option value="Label">{kindLabel.Label}</option><option value="Playlist">{kindLabel.Playlist}</option>
        </select></label>
        <label>Name<input value={name} onChange={event => setName(event.target.value)} required maxLength={120}/></label>
        <label>Submission or contact link<input type="url" value={url} onChange={event => setUrl(event.target.value)} required maxLength={2000}/></label>
        <button type="submit" className="workspace-button-primary" disabled={!ready}>Add contact</button>
      </form>
    </details>
    <h3>Your outreach list</h3>
    {!ready ? <p>Loading your saved list…</p> : targets.length === 0 && <p>Add a contact to draft your first pitch.</p>}
    {targets.length > 0 && <>
      <label>Listening link<input type="url" value={listening} onChange={event => setListening(event.target.value)} placeholder="Private listening link or release link" /></label>
      <div className="studio-item-grid studio-item-grid--targets">
      {targets.map(target => <article key={target.id} className={'outreach-target studio-item-card studio-item-card--target'
        + (editing?.id === target.id || pitch?.id === target.id ? ' studio-item-card--active' : '')}>
        <h4>{displayName(target.name)}</h4>
        <p>{kindLabel[target.kind]} · <a href={target.url} target="_blank" rel="noreferrer">Open submission link</a></p>
        <label>Status · {displayName(target.name)}<select value={target.stage} onChange={event => writeTarget({...target, stage: event.target.value as Stage})}>
          {stages.map(stage => <option key={stage} value={stage}>{stageLabel[stage]}</option>)}
        </select></label>
        {target.notes && <p>{target.notes}</p>}
        <button type="button" className="workspace-button-primary" aria-label={'Draft pitch for ' + displayName(target.name)} onClick={() => {
          const stream = webUrl(listening);
          if (listening.trim() && !stream) { setStatus('Enter a valid listening link or leave this field blank.'); return; }
          setPitch({id: target.id, text: makePitch(target, title, artist.trim(), styleTerm, stream, clip)});
          setStatus('');
        }}>Draft pitch</button>
        {pitch?.id === target.id && <>
          <label>Pitch draft<textarea rows={5} value={pitch.text} onChange={event => setPitch({id: target.id, text: event.target.value})}/></label>
          <button type="button" className="workspace-button-secondary" onClick={() => void copyDraft()}>Copy draft</button>
        </>}
        <button type="button" className="workspace-button-secondary" aria-label={'Edit contact details: ' + displayName(target.name)} onClick={() => setEditing({...target})}>Edit contact details</button>
        {editing?.id === target.id && <form onSubmit={event => {
          event.preventDefault();
          const validUrl = webUrl(editing.url);
          if (!validUrl) { setStatus('Enter a valid link.'); return; }
          writeTarget({...editing, name: editing.name.trim(), url: validUrl, stage: target.stage});
          setEditing(null);
        }}>
          <label>Contact name<input required value={editing.name} maxLength={120} onChange={event => setEditing({...editing, name: event.target.value})}/></label>
          <label>Submission link<input type="url" required value={editing.url} maxLength={2000} onChange={event => setEditing({...editing, url: event.target.value})}/></label>
          <label>Notes<textarea value={editing.notes} maxLength={2000} rows={3} onChange={event => setEditing({...editing, notes: event.target.value})}/></label>
          <div className="studio-card-actions">
            <button type="submit" className="workspace-button-primary" disabled={!editing.name.trim()}>Save changes</button>
            <button type="button" className="workspace-button-secondary" onClick={() => setEditing(null)}>Cancel</button>
            <button type="button" className="workspace-button-secondary" onClick={() => removeTarget(target)}>Remove from list</button>
          </div>
        </form>}
      </article>)}
      </div>
    </>}
    {status && <p role="status">{status}</p>}
    {removed && <button type="button" className="workspace-button-secondary" onClick={() => { writeTarget(removed); setRemoved(null); }}>Restore removed contact</button>}
    <small>Your list and statuses are saved in this browser.</small>
  </section>;
}
