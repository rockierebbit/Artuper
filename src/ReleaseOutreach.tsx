import {useEffect, useState} from 'react';
import {trackFingerprint} from './trackIdentity';
import OutreachDiscovery, {routeLabel} from './OutreachDiscovery';
import {editorialPitch, instagramHandle, outreachDirectory, type DirectoryEntry, type OutreachKind, type OutreachRoute} from './outreachDirectory';

const stages = ['To check', 'Ready', 'Submitted', 'Replied', 'Passed'] as const;
type Stage = typeof stages[number];

const stageLabel: Record<Stage, string> = {
  'To check': 'To review',
  Ready: 'Ready to send',
  Submitted: 'Submitted',
  Replied: 'Reply received',
  Passed: 'Skipped',
};
const kindLabel: Record<OutreachKind, string> = {Label: 'Label', Playlist: 'Playlist', DJ: 'DJ'};

type Target = {
  id: string;
  name: string;
  kind: OutreachKind;
  url: string;
  stage: Stage;
  notes: string;
  route?: OutreachRoute;
  draft?: string;
  routeCheckedAt?: string;
  routeCheckText?: string;
};

function displayName(name: string) {
  return name === editorialPitch.name ? 'Spotify editorial playlists' : name;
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
      if (!data.name?.trim() || !Object.hasOwn(kindLabel, data.kind) || !stages.includes(data.stage) || !url) return [];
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
  if (target.kind === 'DJ') {
    const intro = artist ? 'I’m ' + artist + '. ' : '';
    const genre = style ? style + ' ' : '';
    const listen = listening ? '\n' + listening + (clip ? ' · preview from ' + timestamp(clip.start) : '') : '';
    return 'Hi ' + target.name + ', [mention a set or track you actually listened to]. ' + intro +
      'I have a new ' + genre + 'track, “' + title + '”. Would it fit one of your upcoming sets?' + listen;
  }
  return target.kind === 'Label'
    ? 'Hi ' + target.name + ' team,\n\nI’d like to share ' + release + cue + link + '\n\nThanks for listening.' + (artist ? '\n' + artist : '')
    : 'I’d like to share ' + release + cue + link + '\n\nThanks for considering it.';
}

export default function ReleaseOutreach({file, artist, style, researchStyle, clip}: {
  file: File;
  artist: string;
  style?: string;
  researchStyle?: string;
  clip?: {start: number; end: number} | null;
}) {
  const [prefix, setPrefix] = useState('');
  const [ready, setReady] = useState(false);
  const [targets, setTargets] = useState<Target[]>([]);
  const [category, setCategory] = useState<OutreachKind>('Label');
  const [kind, setKind] = useState<OutreachKind>('Label');
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [listening, setListening] = useState('');
  const [editing, setEditing] = useState<Target | null>(null);
  const [pitch, setPitch] = useState<{id: string; text: string} | null>(null);
  const [removed, setRemoved] = useState<Target | null>(null);
  const [status, setStatus] = useState('');
  const [checkingRoute, setCheckingRoute] = useState('');
  const cleanName = file.name.replace(/\.[^.]+$/, '');
  const title = cleanName.replace(/^.+?\s+[-–—]\s+/, '') || cleanName;
  const styleTerm = style?.trim() ?? '';
  const visibleTargets = targets.filter(target => target.kind === category);
  const stageCounts = stages.reduce<Record<Stage, number>>((counts, stage) => {
    counts[stage] = targets.filter(target => target.stage === stage).length;
    return counts;
  }, {'To check': 0, Ready: 0, Submitted: 0, Replied: 0, Passed: 0});
  const cockpitNext = stageCounts.Ready > 0
    ? 'Draft and review the next pitch.'
    : stageCounts['To check'] > 0
      ? 'Open the contacts marked To review and confirm the route.'
      : 'Add a high-fit contact from the directory.';
  const priorityTargets = [...targets]
    .filter(target => target.stage !== 'Passed' && target.stage !== 'Submitted')
    .map(target => ({target, score: (target.stage === 'Ready' ? 40 : target.stage === 'To check' ? 25 : 10) + (target.route === 'submission' ? 30 : target.route === 'instagram' ? 15 : 5) + (target.draft ? 10 : 0)}))
    .sort((a, b) => b.score - a.score || a.target.name.localeCompare(b.target.name))
    .slice(0, 3);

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

  function addTarget(draft: Pick<Target, 'name' | 'url' | 'kind' | 'notes' | 'route'>) {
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

  function checkRoute(target: Target) {
    setCheckingRoute(target.id);
    window.open(target.url, '_blank', 'noopener,noreferrer');
    writeTarget({...target, routeCheckedAt: new Date().toISOString(), routeCheckText: 'Opened for manual check'});
    setCheckingRoute('');
  }

  return <section className="release-outreach" aria-labelledby="outreach">
    <h2 id="outreach">Outreach directory</h2>
    <p>{title}{styleTerm ? ' · ' + styleTerm : ''}</p>
    {!styleTerm && researchStyle && <p className="outreach-method">Searching with tentative style suggestions: {researchStyle}. Confirm your genre before including it in a pitch.</p>}
    <section className="outreach-cockpit" aria-labelledby="outreach-cockpit-title">
      <h3 id="outreach-cockpit-title">Submission cockpit</h3>
      <p><strong>Next action</strong> · {cockpitNext}</p>
      <dl className="workflow-summary outreach-cockpit-stats">
        <div className="workflow-stat"><dt>To review</dt><dd>{stageCounts['To check']}</dd></div>
        <div className="workflow-stat"><dt>Ready</dt><dd>{stageCounts.Ready}</dd></div>
        <div className="workflow-stat"><dt>Submitted</dt><dd>{stageCounts.Submitted}</dd></div>
        <div className="workflow-stat"><dt>Replies</dt><dd>{stageCounts.Replied}</dd></div>
      </dl>
      {priorityTargets.length > 0 && <div className="outreach-priority-list">
        <strong>Priority shortlist</strong>
        <ol>{priorityTargets.map(({target, score}) => <li key={target.id}><span>{displayName(target.name)}</span><small>{score} priority points · {stageLabel[target.stage]}</small></li>)}</ol>
      </div>}
    </section>
    <OutreachDiscovery kind={category} style={researchStyle || styleTerm} ready={ready} onKind={value => {
      setCategory(value);
      setKind(value);
      setStatus('');
    }} hasContact={(entry: DirectoryEntry) => targets.some(target => target.name === entry.name && target.kind === entry.kind && target.url === webUrl(entry.url))}
      onAdd={entry => addTarget({
        name: entry.name, kind: entry.kind, url: entry.url, route: entry.route, notes: entry.evidence + "\n" + entry.guidance,
      })}/>
    <details>
      <summary>Add your own contact</summary>
      <form onSubmit={event => {
        event.preventDefault();
        if (addTarget({name, url, kind, notes: ''})) {
          setName('');
          setUrl('');
          setCategory(kind);
        }
      }}>
        <label>Contact type<select value={kind} onChange={event => setKind(event.target.value as OutreachKind)}>
          <option value="Label">{kindLabel.Label}</option><option value="Playlist">{kindLabel.Playlist}</option><option value="DJ">{kindLabel.DJ}</option>
        </select></label>
        <label>Name<input value={name} onChange={event => setName(event.target.value)} required maxLength={120}/></label>
        <label>{kind === 'DJ' ? 'Instagram profile or contact link' : 'Submission or contact link'}<input type="url" value={url} onChange={event => setUrl(event.target.value)} required maxLength={2000}/></label>
        <button type="submit" className="workspace-button-primary" disabled={!ready}>Add contact</button>
      </form>
    </details>
    <h3>Your outreach list</h3>
    {!ready ? <p>Loading your saved list…</p> : visibleTargets.length === 0 && <p>Add a {kindLabel[category].toLowerCase()} to start this list.</p>}
    {visibleTargets.length > 0 && <>
      <label>Listening link<input type="url" value={listening} onChange={event => setListening(event.target.value)} placeholder="Private listening link or release link" /></label>
      <div className="studio-item-grid studio-item-grid--targets">
      {visibleTargets.map(target => {
      const handle = target.kind === 'DJ' ? instagramHandle(target.url) : '';
      const route = target.route ?? outreachDirectory.find(entry => entry.kind === target.kind && entry.name === target.name && webUrl(entry.url) === target.url)?.route;
      return <article key={target.id} className={'outreach-target studio-item-card studio-item-card--target'
        + (editing?.id === target.id || pitch?.id === target.id ? ' studio-item-card--active' : '')}>
        <h4>{displayName(target.name)}</h4>
        <p>{kindLabel[target.kind]} · {route && routeLabel(route, target.kind) + ' · '}<a href={target.url} target="_blank" rel="noreferrer">{route === 'research' ? 'Open research link' : handle ? 'View Instagram profile' : 'Open contact link'}</a></p>
        <div className="studio-card-actions">
          <button type="button" className="workspace-button-secondary" disabled={checkingRoute === target.id} onClick={() => checkRoute(target)}>
            {checkingRoute === target.id ? 'Opening link…' : 'Open for manual review'}
          </button>
          {target.routeCheckedAt && <small className="route-check-ok">
            {target.routeCheckText ?? 'Opened for manual check'} · {new Date(target.routeCheckedAt).toLocaleString()}
          </small>}
        </div>
        <label>Status · {displayName(target.name)}<select value={target.stage} onChange={event => writeTarget({...target, stage: event.target.value as Stage})}>
          {stages.map(stage => <option key={stage} value={stage}>{stageLabel[stage]}</option>)}
        </select></label>
        {target.notes && <p>{target.notes}</p>}
        {route === 'research' && <p><small>Add a confirmed contact link before preparing a pitch.</small></p>}
        {route !== 'research' && <button type="button" className="workspace-button-primary" aria-label={(target.kind === 'DJ' ? 'Draft DM for ' : 'Draft pitch for ') + displayName(target.name)} onClick={() => {
          const stream = webUrl(listening);
          if (listening.trim() && !stream) { setStatus('Enter a valid listening link or leave this field blank.'); return; }
          setPitch({id: target.id, text: target.draft ?? makePitch(target, title, artist.trim(), styleTerm, stream, clip)});
          setStatus('');
        }}>{target.kind === 'DJ' ? 'Draft Instagram DM' : 'Draft pitch'}</button>}
        {pitch?.id === target.id && <>
          {target.kind === 'DJ' && <small>Replace the bracketed line with a genuine reference. Paste the message in Instagram yourself.</small>}
          <label>{target.kind === 'DJ' ? 'DM draft' : 'Pitch draft'}<textarea rows={5} value={pitch.text} onChange={event => setPitch({id: target.id, text: event.target.value})}/></label>
          <button type="button" className="workspace-button-secondary" onClick={() => void copyDraft()}>Copy draft</button>
          <button type="button" className="workspace-button-secondary" disabled={!pitch.text.trim() || pitch.text === target.draft}
            onClick={() => writeTarget({...target, draft: pitch.text})}>Save draft</button>
          {handle && <a href={'https://ig.me/m/' + handle} target="_blank" rel="noreferrer">Open Instagram DM</a>}
        </>}
        <button type="button" className="workspace-button-secondary" aria-label={'Edit contact details: ' + displayName(target.name)} onClick={() => setEditing({...target})}>Edit contact details</button>
        {editing?.id === target.id && <form onSubmit={event => {
          event.preventDefault();
          const validUrl = webUrl(editing.url);
          if (!validUrl) { setStatus('Enter a valid link.'); return; }
          writeTarget({...editing, name: editing.name.trim(), url: validUrl, stage: target.stage, route: validUrl === target.url ? editing.route : undefined});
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
      </article>})}
      </div>
    </>}
    {status && <p role="status">{status}</p>}
    {removed && <button type="button" className="workspace-button-secondary" onClick={() => { writeTarget(removed); setRemoved(null); }}>Restore removed contact</button>}
    <small>Your list and statuses are saved in this browser.</small>
  </section>;
}
