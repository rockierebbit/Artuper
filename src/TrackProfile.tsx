import {useEffect, useState} from 'react';
import {trackFingerprint} from './trackIdentity';

export type TrackCorrections = {style: string; bpm: number | null};

function readCorrections(key: string): TrackCorrections | null {
  if (!key) return null;
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  const data = JSON.parse(raw);
  const style = typeof data?.style === 'string' ? data.style.trim().slice(0, 100) : '';
  const bpm = typeof data?.bpm === 'number' && data.bpm >= 30 && data.bpm <= 300 ? data.bpm : null;
  return style || bpm !== null ? {style, bpm} : null;
}

export default function TrackProfileEditor({file, onChange}: {
  file: File;
  onChange: (value: TrackCorrections | null) => void;
}) {
  const [key, setKey] = useState('');
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState<TrackCorrections | null>(null);
  const [style, setStyle] = useState('');
  const [bpm, setBpm] = useState('');
  const [status, setStatus] = useState('');

  useEffect(() => {
    let active = true;
    async function restore() {
      try {
        const fingerprint = await trackFingerprint(file);
        const identity = fingerprint ? 'artuper.track-profile.' + fingerprint : '';
        if (!active) return;
        const value = readCorrections(identity);
        setKey(identity);
        setSaved(value);
        setStyle(value?.style ?? '');
        setBpm(value?.bpm?.toString() ?? '');
        onChange(value);
      } catch {
        if (active) setStatus('Nie udało się odczytać zapisanego profilu. Nadal możesz go ustawić w tej sesji.');
      } finally {
        if (active) setReady(true);
      }
    }
    void restore();
    return () => { active = false; };
  }, [file, onChange]);

  function apply(value: TrackCorrections | null) {
    setSaved(value);
    onChange(value);
    try {
      if (!key) throw new Error('Brak dostępu do pamięci przeglądarki');
      if (value) localStorage.setItem(key, JSON.stringify(value));
      else localStorage.removeItem(key);
      setStatus(value ? 'Profil zapisany w tej przeglądarce.' : 'Usunięto zapisane poprawki profilu.');
    } catch {
      setStatus(value ? 'Profil zmieniono na czas tej sesji. Zapis w przeglądarce jest niedostępny.' : 'Poprawki wyczyszczono na czas tej sesji.');
    }
  }

  return <section aria-labelledby="confirmed-track-profile">
    <h3 id="confirmed-track-profile">Potwierdź profil utworu</h3>
    <p>Podaj gatunek lub tempo, jeśli znasz dokładniejszą wartość. Artuper użyje jej w kampanii i przy doborze labeli.</p>
    <form onSubmit={event => {
      event.preventDefault();
      const value = {style: style.trim(), bpm: bpm ? Number(bpm) : null};
      if (value.style || value.bpm !== null) apply(value);
    }}>
      <label>Gatunek lub podgatunek<input value={style} onChange={event => {
        setStyle(event.target.value);
        setStatus('');
      }} placeholder="np. Progressive Breaks" maxLength={100} disabled={!ready}/></label>
      <label>Znane tempo (BPM)<input type="number" min={30} max={300} step="any" value={bpm} onChange={event => {
        setBpm(event.target.value);
        setStatus('');
      }} disabled={!ready}/></label>
      <button disabled={!ready || (!style.trim() && !bpm)}>Zapisz profil</button>
      {saved && <button type="button" onClick={() => {
        setStyle('');
        setBpm('');
        apply(null);
      }}>Wyczyść moje poprawki</button>}
    </form>
    {status && <small role="status">{status}</small>}
  </section>;
}
