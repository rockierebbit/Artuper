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

export default function TrackProfileEditor({file, onChange, suggestedStyle='', suggestedTempos=[]}: {
  file: File;
  onChange: (value: TrackCorrections | null) => void;
  suggestedStyle?: string;
  suggestedTempos?: number[];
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
        if (active) setStatus('Could not load the saved profile. You can still set it for this session.');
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
      if (!key) throw new Error('Browser storage is unavailable');
      if (value) localStorage.setItem(key, JSON.stringify(value));
      else localStorage.removeItem(key);
      setStatus(value ? 'Profile saved in this browser.' : 'Saved profile corrections cleared.');
    } catch {
      setStatus(value ? 'Profile updated for this session. Browser storage is unavailable.' : 'Profile corrections cleared for this session.');
    }
  }

  return <section aria-labelledby="confirmed-track-profile">
    <h3 id="confirmed-track-profile">Confirm your track profile</h3>
    <p>If you know the genre or tempo, enter it here. Artuper uses those details for your campaign and label suggestions.</p>
    <form onSubmit={event => {
      event.preventDefault();
      const value = {style: style.trim(), bpm: bpm ? Number(bpm) : null};
      if (value.style || value.bpm !== null) apply(value);
    }}>
      <label>Genre or subgenres<input value={style} onChange={event => {
        setStyle(event.target.value);
        setStatus('');
      }} placeholder="e.g. Hard Trance / Neo Rave" maxLength={100} disabled={!ready}/></label>
      {suggestedStyle && suggestedStyle!==style && <div className="workspace-inline-actions">
        <button type="button" className="workspace-button-secondary" disabled={!ready} onClick={()=>{setStyle(suggestedStyle);setStatus('Review the combined styles before saving.')}}>Use all suggested styles</button>
        {suggestedStyle.split(' / ').slice(0,5).map(candidate=><button type="button" className="workspace-button-secondary" key={candidate} disabled={!ready} onClick={()=>{setStyle(previous=>[...new Set([...previous.split(/\s*[/,;]\s*/).filter(Boolean),candidate])].join(' / ').slice(0,100));setStatus('Review the suggested styles before saving.')}}>Add {candidate}</button>)}
      </div>}
      <label>Known tempo (BPM)<input type="number" min={30} max={300} step="any" value={bpm} onChange={event => {
        setBpm(event.target.value);
        setStatus('');
      }} disabled={!ready}/></label>
      {suggestedTempos.length>0 && <div className="workspace-inline-actions">
        {suggestedTempos.map(candidate=><button type="button" className="workspace-button-secondary" key={candidate} disabled={!ready} onClick={()=>{setBpm(String(candidate));setStatus('Review the tempo before saving.')}}>{candidate} BPM</button>)}
      </div>}
      <button disabled={!ready || (!style.trim() && !bpm)}>Save profile</button>
      {saved && <button type="button" onClick={() => {
        setStyle('');
        setBpm('');
        apply(null);
      }}>Clear my corrections</button>}
    </form>
    {status && <small role="status">{status}</small>}
  </section>;
}
