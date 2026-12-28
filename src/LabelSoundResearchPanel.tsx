import {useMemo,useState} from 'react';
import {labelKey,type AcousticReference} from './acousticMatch';
import {crossCheckedReferences,releaseIsUnmeasured,soundResearch,soundResearchChecked,sourceCorroboration} from './labelSoundResearch';
export default function LabelSoundResearchPanel({refs,selected}:{refs:AcousticReference[];selected?:string}){
 const [filter,setFilter]=useState(selected??'');
 const checked=useMemo(()=>crossCheckedReferences(refs),[refs]);
 const conflicts=refs.filter(r=>sourceCorroboration(r).status==='imprint conflict');
 const rows=soundResearch.filter(r=>!filter||labelKey(r.label).includes(labelKey(filter)));
 return <details className="studio-item-card" open>
 <summary><strong>Label sound intelligence · official sources</strong> · {soundResearch.length} catalogues · {checked.length} local release families cross-checked</summary>
 <p>Source review {soundResearchChecked}: label catalogues, official YouTube, Spotify release credits and owner links. Only your authorized audio profiles provide acoustic evidence; online metadata and playlist links are not measured audio.</p>
 {conflicts.length>0&&<p role="status"><strong>{conflicts.length} imprint conflict(s):</strong> {conflicts.map(r=>r.title+' → '+sourceCorroboration(r).claim?.imprint).join(' · ')}. These are excluded from strict source-checked matching.</p>}
 <label>Research catalogue<input value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Search label or clear to see all"/></label>
 {rows.map(r=>{const local=refs.filter(x=>labelKey(x.label)===labelKey(r.label));const confirmed=checked.filter(x=>labelKey(x.label)===labelKey(r.label));const missing=r.claims.filter(c=>releaseIsUnmeasured(r.label,c,local));return <details className="studio-item-card" key={r.label}><summary><strong>{r.label}</strong> · {confirmed.length}/{local.length} local families cross-checked · {missing.length} unmeasured release candidates</summary>
 <p>{r.direction}</p><small>{r.caution}</small>
 <p><strong>Source trail</strong></p>{r.sources.map((s,i)=><p key={i}><a href={s.url} target="_blank" rel="noreferrer">{s.platform}</a> · {s.role} · {s.note}</p>)}
 {confirmed.length>0&&<><strong>Cross-checked against your library</strong>{confirmed.map(x=><p key={x.id}>{x.artist} – {x.title} · <a href={sourceCorroboration(x).claim!.url} target="_blank" rel="noreferrer">Release family source</a></p>)}<small>Matching title and artist supports label attribution, not an identical version, mix or mastering.</small></>}
 {missing.length>0&&<><p><strong>Research queue · acquire authorized audio for measurement</strong></p>{missing.map((c,i)=><p key={i}><a href={c.url} target="_blank" rel="noreferrer">{c.artist} – {c.title}</a>{c.date?' · '+c.date:''}</p>)}</>}
 {r.claims.some(c=>c.scope==='package'||c.imprint)&&<><p><strong>Separately review packages / imprints</strong></p>{r.claims.filter(c=>c.scope==='package'||c.imprint).map((c,i)=><p key={i}><a href={c.url} target="_blank" rel="noreferrer">{c.artist} – {c.title}</a> · {c.imprint??'release package; track list not verified'}</p>)}</>}
 <p><a href={'https://www.google.com/search?q='+encodeURIComponent(r.label+' official latest releases Spotify YouTube label catalogue')} target="_blank" rel="noreferrer">Find more recent releases</a></p>
 </details>})}{!rows.length&&<p>No curated source report yet. Clear the filter to see researched catalogues.</p>}
 </details>
}
