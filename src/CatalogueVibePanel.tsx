import {useState} from 'react';
import {catalogueSeed,catalogueKey,importCatalogueRows,mergeCatalogueReferences,type ReleaseReference} from './catalogueVibe';
import {labelKey} from './acousticMatch';
export default function CatalogueVibePanel({rows,setRows,selected,labels}:{rows:ReleaseReference[];setRows:(r:ReleaseReference[])=>void;selected?:string;labels:string[]}){
 const [label,setLabel]=useState(selected??''),[input,setInput]=useState(''),[notice,setNotice]=useState(''),[confirmed,setConfirmed]=useState(false),[limit,setLimit]=useState(40);
 const all=mergeCatalogueReferences([...catalogueSeed,...rows]),display=all.filter(r=>!label||labelKey(r.label)===labelKey(label)).sort((a,b)=>b.released.localeCompare(a.released));
 const options=[...new Set([...labels,...all.map(r=>r.label)])].sort();
 function save(next:ReleaseReference[]){setRows(next);try{localStorage.setItem(catalogueKey,JSON.stringify(next));}catch{setNotice('Unable to persist in this browser.');}}
 return <details className="studio-item-card"><summary><strong>Recent catalogue evidence</strong> · {all.length} sourced release records · {new Set(all.map(r=>labelKey(r.label))).size} catalogues</summary>
 <p>Public release metadata is not measured audio. This dated sample contains recent attributed release families and can be extended with source-checked records. Check titles, artists, dates, styles and BPM at the source. Never paste an audio download URL.</p>
 <label>Catalogue<select value={label} onChange={e=>{setLabel(e.target.value);setLimit(40);}}><option value="">All sampled labels</option>{options.map(n=><option key={n}>{n}</option>)}</select></label>
 <p>{Math.min(limit,display.length)} of {display.length} release families shown.</p><div>{display.slice(0,limit).map(r=><p key={r.label+r.artist+r.title}><strong>{r.artist} – {r.title}</strong><br/><small>{r.label} · {r.released} · {r.genres.join(' / ')} · {r.bpm??'—'} BPM · <a href={r.url} target="_blank" rel="noreferrer">Source</a>{r.imprintUrl&&<> · <a href={r.imprintUrl} target="_blank" rel="noreferrer">Imprint</a></>}</small></p>)}</div>{display.length>limit&&<button onClick={()=>setLimit(n=>n+40)}>Show 40 more</button>}
 <label>Add release metadata (one row per release)<textarea value={input} onChange={e=>setInput(e.target.value)} rows={4} placeholder="Label ~ Artist ~ Title ~ YYYY-MM-DD ~ Hard Trance|Tech Trance ~ 145 ~ https://release-source"/></label>
 <label className="desk-check"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> I checked the release details at the listed source.</label>
 <button disabled={!confirmed||!input.trim()} onClick={()=>{const added=importCatalogueRows(input);if(!added.length){setNotice('No valid rows. Check all fields and source URL.');return}save(mergeCatalogueReferences([...rows,...added]));setInput('');setConfirmed(false);setNotice(added.length+' valid sourced rows added.');}}>Import catalogue records</button>{notice&&<p role="status">{notice}</p>}
 </details>
}
