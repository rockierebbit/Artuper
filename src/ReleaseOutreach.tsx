import {useEffect, useState} from 'react';
import {trackFingerprint} from './trackIdentity';

const stages = ['To check', 'Ready', 'Submitted', 'Replied', 'Passed'] as const;
type Stage = typeof stages[number];
type Kind = 'Label' | 'Playlist';

const stageLabel: Record<Stage, string> = {
  'To check': 'Do sprawdzenia',
  Ready: 'Gotowe do wysłania',
  Submitted: 'Wysłane',
  Replied: 'Odpowiedź',
  Passed: 'Odpuszczone',
};
const kindLabel: Record<Kind, string> = {Label: 'Wytwórnia', Playlist: 'Playlista'};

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
  guidance: 'Gdy dystrybutor dostarczy wydanie, otwórz Music → Upcoming i wybierz nieopublikowany utwór. Wyślij zgłoszenie co najmniej 7 dni przed premierą, by utwór mógł trafić do Release Radar Twoich obserwujących.',
};

const progressiveBreaksLabels: Source[] = [
  {
    name: 'Morphosis Records',
    kind: 'Label',
    url: 'https://www.morphosisrecords.com/',
    evidence: 'https://morphosis.bandcamp.com/album/dreams',
    guidance: 'Szukają niewydanych utworów w stylu melodic Progressive Breaks. W sekcji Demos przyjmują prywatny link SoundCloud albo plik MP3 320 kb/s przez formularz. Dołącz krótkie bio i dane kontaktowe.',
  },
  {
    name: 'Pro B Tech Music',
    kind: 'Label',
    url: 'https://probtechmusic.com/ar-and-demos/',
    evidence: 'https://inflyteapp.com/r/ihl196',
    guidance: 'Progressive Breaks jest wśród stylów wytwórni. Przygotuj prywatny link do odsłuchu i krótko opisz, dlaczego utwór pasuje do katalogu. Zajrzyj do aktualnych instrukcji formularza.',
  },
];

function displayName(name: string) {
  return name === spotify.name ? 'Spotify · playlisty redakcyjne' : name;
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
      catch { setStatus('Nie udało się odczytać zapisanej listy.'); }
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
        if (active) setStatus('Pamięć przeglądarki jest niedostępna. Lista będzie dostępna do zamknięcia tej karty.');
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
      setStatus('Zapisano w tej przeglądarce.');
    } catch {
      setStatus('Zmiana jest widoczna w tej karcie. Przeglądarka jej nie zapisała.');
    }
  }

  function addTarget(draft: Pick<Target, 'name' | 'url' | 'kind' | 'notes'>) {
    const validUrl = webUrl(draft.url);
    if (!draft.name.trim() || !validUrl || !ready) {
      setStatus('Wpisz nazwę i poprawny link.');
      return false;
    }
    if (targets.some(item => item.kind === draft.kind && item.name.toLowerCase() === draft.name.trim().toLowerCase() && item.url === validUrl)) {
      setStatus('Ten odbiorca jest już na Twojej liście.');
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
      setStatus('Usunięto odbiorcę z listy.');
    } catch {
      setStatus('Nie udało się usunąć odbiorcy.');
    }
  }

  async function copyDraft() {
    if (!pitch) return;
    try {
      await navigator.clipboard.writeText(pitch.text);
      setStatus('Skopiowano szkic zgłoszenia.');
    } catch {
      setStatus('Nie udało się skopiować automatycznie. Możesz zaznaczyć tekst szkicu i skopiować go ręcznie.');
    }
  }

  return <section className="release-outreach" aria-labelledby="outreach">
    <h2 id="outreach">Wytwórnie i playlisty</h2>
    <p>{title}{styleTerm ? ' · ' + styleTerm : ''}</p>
    <h3>Sprawdzone źródła zgłoszeń</h3>
    <p>Dodaj wybranego odbiorcę do listy, a potem przygotuj szkic zgłoszenia. Zgłoszenie wysyłasz przez oficjalny formularz.</p>
    <small>Linki sprawdzone 5 grudnia 2026.</small>
    <div className="studio-item-grid studio-item-grid--sources">
      {sources.map(source => {
        const included = targets.some(target => target.name === source.name && target.url === source.url);
        const addLabel = included ? 'Na Twojej liście' : 'Dodaj do listy';
        return <article key={source.name} className={'studio-item-card studio-item-card--source' + (included ? ' studio-item-card--active' : '')}>
          <h4>{displayName(source.name)}</h4>
          <p>{source.guidance}</p>
          <p><a href={source.url} target="_blank" rel="noreferrer">{source.kind === 'Label' ? 'Oficjalne instrukcje wysłania demo' : 'Otwórz Spotify for Artists'}</a> · <a href={source.evidence} target="_blank" rel="noreferrer">{source.kind === 'Label' ? 'Katalog lub profil wytwórni' : 'Instrukcja Spotify'}</a></p>
          <button type="button" className="workspace-button-secondary" aria-label={addLabel + ': ' + displayName(source.name)} disabled={!ready || included} onClick={() =>
            addTarget({name: source.name, kind: source.kind, url: source.url, notes: source.guidance})}>{addLabel}</button>
        </article>;
      })}
    </div>
    <details>
      <summary>Gdzie szukać innych odbiorców?</summary>
      <p><a href={catalogue} target="_blank" rel="noreferrer">Przejrzyj wydania{styleTerm ? ' w stylu ' + styleTerm : ''} na Discogs</a> i sprawdź, które wytwórnie publikują podobną muzykę. Instrukcji zgłoszeń szukaj na stronie danej wytwórni.</p>
      <p><a href="https://play.soundplate.com/" target="_blank" rel="noreferrer">Przejrzyj zgłoszenia na niezależne playlisty w Soundplate</a>. Przed połączeniem konta Spotify <a href="https://soundplate.com/unlock-codes-on-soundplate/" target="_blank" rel="noreferrer">sprawdź zasady zgłoszeń i obserwowania</a>.</p>
    </details>
    <details>
      <summary>Dodaj własnego odbiorcę</summary>
      <form onSubmit={event => {
        event.preventDefault();
        if (addTarget({name, url, kind, notes: ''})) {
          setName('');
          setUrl('');
        }
      }}>
        <label>Typ odbiorcy<select value={kind} onChange={event => setKind(event.target.value as Kind)}>
          <option value="Label">{kindLabel.Label}</option><option value="Playlist">{kindLabel.Playlist}</option>
        </select></label>
        <label>Nazwa<input value={name} onChange={event => setName(event.target.value)} required maxLength={120}/></label>
        <label>Link do zgłoszeń lub kontaktu<input type="url" value={url} onChange={event => setUrl(event.target.value)} required maxLength={2000}/></label>
        <button type="submit" className="workspace-button-primary" disabled={!ready}>Dodaj odbiorcę</button>
      </form>
    </details>
    <h3>Twoja lista zgłoszeń</h3>
    {!ready ? <p>Odczytuję zapisaną listę…</p> : targets.length === 0 && <p>Dodaj odbiorcę, aby przygotować pierwsze zgłoszenie.</p>}
    {targets.length > 0 && <>
      <label>Link do odsłuchu<input type="url" value={listening} onChange={event => setListening(event.target.value)} placeholder="Prywatny odsłuch lub link do wydania" /></label>
      <div className="studio-item-grid studio-item-grid--targets">
      {targets.map(target => <article key={target.id} className={'outreach-target studio-item-card studio-item-card--target'
        + (editing?.id === target.id || pitch?.id === target.id ? ' studio-item-card--active' : '')}>
        <h4>{displayName(target.name)}</h4>
        <p>{kindLabel[target.kind]} · <a href={target.url} target="_blank" rel="noreferrer">Otwórz link do zgłoszeń</a></p>
        <label>Status · {displayName(target.name)}<select value={target.stage} onChange={event => writeTarget({...target, stage: event.target.value as Stage})}>
          {stages.map(stage => <option key={stage} value={stage}>{stageLabel[stage]}</option>)}
        </select></label>
        {target.notes && <p>{target.notes}</p>}
        <button type="button" className="workspace-button-primary" aria-label={'Przygotuj szkic zgłoszenia dla ' + displayName(target.name)} onClick={() => {
          const stream = webUrl(listening);
          if (listening.trim() && !stream) { setStatus('Wpisz poprawny link do odsłuchu albo zostaw to pole puste.'); return; }
          setPitch({id: target.id, text: makePitch(target, title, artist.trim(), styleTerm, stream, clip)});
          setStatus('');
        }}>Przygotuj szkic zgłoszenia</button>
        {pitch?.id === target.id && <>
          <label>Szkic zgłoszenia (EN)<textarea rows={5} value={pitch.text} onChange={event => setPitch({id: target.id, text: event.target.value})}/></label>
          <button type="button" className="workspace-button-secondary" onClick={() => void copyDraft()}>Skopiuj szkic</button>
        </>}
        <button type="button" className="workspace-button-secondary" aria-label={'Edytuj dane odbiorcy: ' + displayName(target.name)} onClick={() => setEditing({...target})}>Edytuj dane odbiorcy</button>
        {editing?.id === target.id && <form onSubmit={event => {
          event.preventDefault();
          const validUrl = webUrl(editing.url);
          if (!validUrl) { setStatus('Wpisz poprawny link.'); return; }
          writeTarget({...editing, name: editing.name.trim(), url: validUrl, stage: target.stage});
          setEditing(null);
        }}>
          <label>Nazwa odbiorcy<input required value={editing.name} maxLength={120} onChange={event => setEditing({...editing, name: event.target.value})}/></label>
          <label>Link do zgłoszeń<input type="url" required value={editing.url} maxLength={2000} onChange={event => setEditing({...editing, url: event.target.value})}/></label>
          <label>Notatki<textarea value={editing.notes} maxLength={2000} rows={3} onChange={event => setEditing({...editing, notes: event.target.value})}/></label>
          <div className="studio-card-actions">
            <button type="submit" className="workspace-button-primary" disabled={!editing.name.trim()}>Zapisz zmiany</button>
            <button type="button" className="workspace-button-secondary" onClick={() => setEditing(null)}>Anuluj</button>
            <button type="button" className="workspace-button-secondary" onClick={() => removeTarget(target)}>Usuń z listy</button>
          </div>
        </form>}
      </article>)}
      </div>
    </>}
    {status && <p role="status">{status}</p>}
    {removed && <button type="button" className="workspace-button-secondary" onClick={() => { writeTarget(removed); setRemoved(null); }}>Przywróć usuniętego odbiorcę</button>}
    <small>Lista i statusy zostają w tej przeglądarce.</small>
  </section>;
}
