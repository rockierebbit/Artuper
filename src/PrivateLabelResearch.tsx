import {useState} from 'react';
import {exportResearch, mergeResearch, parseResearch, researchStorageKey} from './labelResearch';
import type {DirectoryEntry} from './outreachDirectory';

export default function PrivateLabelResearch({rows, onChange, style}: {rows: DirectoryEntry[]; onChange: (rows: DirectoryEntry[]) => void; style: string}) {
  const [text, setText] = useState('');
  const [defaultStyle, setDefaultStyle] = useState('');
  const [status, setStatus] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  function save(next: DirectoryEntry[], message: string) {
    onChange(next);
    try {
      localStorage.setItem(researchStorageKey, JSON.stringify(next));
      setStatus(message + ' Saved locally.');
    } catch { setStatus(message + ' Browser storage unavailable; export a backup before leaving.'); }
  }
  function importText(input: string) {
    try {
      const incoming = parseResearch(input, defaultStyle.trim() || style);
      if (!incoming.length) {setStatus('No label names found. Check the format.'); return;}
      const next = mergeResearch(rows, incoming);
      save(next, incoming.length + ' research leads processed; ' + next.length + ' unique saved labels.');
      setText('');
    } catch (error) {setStatus(error instanceof Error ? error.message : 'Import failed.');}
  }
  return <details className="private-research">
    <summary>My label research · {rows.length} saved</summary>
    <p>Import your own label research as Markdown, JSON or tab-separated text. Names alone are also supported. No audio or list is sent to Artuper's servers.</p>
    <label>Default style for untagged rows<input value={defaultStyle} onChange={event => setDefaultStyle(event.target.value)} placeholder={style || 'e.g. Hard Trance; Neo Rave'}/></label>
    <label>Import file<input type="file" accept=".md,.txt,.tsv,.json" onChange={async event => {
      const file = event.target.files?.[0];
      if (!file) return;
      if (file.size > 300000) {setStatus('Use a list smaller than 300 KB.'); return;}
      try {importText(await file.text());} catch {setStatus('Could not read the file.');}
      event.target.value = '';
    }}/></label>
    <label>Or paste your list<textarea rows={4} value={text} onChange={event => setText(event.target.value)} placeholder={'Label name\tStyles\tReference release or notes\tWebsite URL'}/></label>
    <div className="workspace-inline-actions">
      <button type="button" className="workspace-button-primary" disabled={!text.trim()} onClick={() => importText(text)}>Import list</button>
      <button type="button" className="workspace-button-secondary" disabled={!rows.length} onClick={() => exportResearch(rows)}>Export backup</button>
      <button type="button" className="workspace-button-secondary" disabled={!rows.length} onClick={() => setConfirmClear(true)}>Clear imported list</button>
    </div>
    {confirmClear && <div className="workspace-inline-actions"><span>Remove your imported label catalogue from this browser?</span>
      <button type="button" onClick={() => {save([], 'Imported list cleared.'); setConfirmClear(false);}}>Clear</button>
      <button type="button" onClick={() => setConfirmClear(false)}>Cancel</button></div>}
    {status && <p role="status">{status}</p>}
  </details>;
}
