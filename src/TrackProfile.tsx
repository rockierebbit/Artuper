import {useEffect, useState} from 'react';

export type TrackCorrections = {style: string; bpm: number | null};

async function storageKey(file: File) {
  if (!crypto.subtle || file.size > 100 * 1024 * 1024) return '';
  const hash = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  const identity = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
  return 'artuper.track-profile.' + identity;
}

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
        const identity = await storageKey(file);
        if (!active) return;
        const value = readCorrections(identity);
        setKey(identity);
        setSaved(value);
        setStyle(value?.style ?? '');
        setBpm(value?.bpm?.toString() ?? '');
        onChange(value);
      } catch {
        if (active) setStatus('Saved profile unavailable. You can still confirm it for this session.');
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
      if (!key) throw new Error('Storage unavailable');
      if (value) localStorage.setItem(key, JSON.stringify(value));
      else localStorage.removeItem(key);
      setStatus(value ? 'Confirmed profile saved on this device.' : 'Confirmed profile cleared.');
    } catch {
      setStatus(value ? 'Confirmed for this session. Browser storage is unavailable.' : 'Cleared for this session.');
    }
  }

  return <section aria-labelledby="confirmed-track-profile">
    <h3 id="confirmed-track-profile">Confirm track profile</h3>
    <p>Use your verified style and tempo in the campaign and video studio.</p>
    <form onSubmit={event => {
      event.preventDefault();
      const value = {style: style.trim(), bpm: bpm ? Number(bpm) : null};
      if (value.style || value.bpm !== null) apply(value);
    }}>
      <label>Confirmed genre or subgenre<input value={style} onChange={event => {
        setStyle(event.target.value);
        setStatus('');
      }} placeholder="e.g. Progressive Breaks" maxLength={100} disabled={!ready}/></label>
      <label>Confirmed BPM<input type="number" min={30} max={300} step="any" value={bpm} onChange={event => {
        setBpm(event.target.value);
        setStatus('');
      }} disabled={!ready}/></label>
      <button disabled={!ready || (!style.trim() && !bpm)}>Confirm profile</button>
      {saved && <button type="button" onClick={() => {
        setStyle('');
        setBpm('');
        apply(null);
      }}>Clear confirmed profile</button>}
    </form>
    {status && <small role="status">{status}</small>}
  </section>;
}
