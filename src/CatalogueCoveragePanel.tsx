import {useMemo,useState} from 'react';
import {catalogueProfile,catalogueAcquisitionQueue,matchCatalogue,type ReleaseReference} from './catalogueVibe';
import {labelKey,independentArtistGroups,compareLabelAudio,type AcousticReference} from './acousticMatch';
import {catalogueFamily,sourceCorroboration} from './labelSoundResearch';
import {recommendRadarGenres} from './radarAssistant';
import type {PitchTrack} from './labelPitch';
const target=20;
export default function CatalogueCoveragePanel({tracks,refs,catalogue}:{tracks:PitchTrack[];refs:AcousticReference[];catalogue:ReleaseReference[]}){
 const [trackIndex,setTrackIndex]=useState(0),[filter,setFilter]=useState(''),[mode,setMode]=useState<'fit'|'gap'|'coverage'>('fit');
 const track=tracks[Math.min(trackIndex,Math.max(0,tracks.length-1))],now=Date.now();
 const list=useMemo(()=>{
  const clean=refs.filter(r=>sourceCorroboration(r).status!=='imprint conflict'),groups=[...new Map(catalogue.map(r=>[labelKey(r.label),r.label])).values()],recs=recommendRadarGenres(track?.style??'',track?.bpm);
  return groups.map(label=>{
   const profile=catalogueProfile(label,catalogue,Date.now());
   const local=clean.filter(r=>labelKey(r.label)===labelKey(label)&&r.profile.active&&r.profile.semantic);
   const measured=local.filter(r=>sourceCorroboration(r).status==='release family corroborated'&&/^https:\/\//.test(r.url)&&Number.isFinite(Date.parse(r.released??''))&&Date.parse(r.released??'')<=Date.now()&&Date.now()-Date.parse(r.released??'')<=730*86400000);
   const count=new Set(measured.map(r=>catalogueFamily(r.label,r.artist??'',r.title))).size;
   const sonic=compareLabelAudio(track?.acoustic,label,local),metadata=recs.length?matchCatalogue(label,recs,track?.bpm,catalogue):null;
   const gap=Math.max(0,target-count);
   return {label,profile,count,local:local.length,groups:independentArtistGroups(measured),sonic,metadata,gap};
  }).filter(r=>r.profile.count);
 },[refs,catalogue,track]);
 const visible=list.filter(r=>labelKey(r.label).includes(labelKey(filter))).sort((a,b)=>mode==='coverage'?b.profile.count-a.profile.count:mode==='gap'?b.gap-a.gap||b.profile.count-a.profile.count:Number(!!a.metadata?.genreConflict)-Number(!!b.metadata?.genreConflict)||(b.metadata?.score??-1)-(a.metadata?.score??-1)||b.profile.count-a.profile.count);
 return <details className="studio-item-card" open>
 <summary><strong>Catalogue learning &amp; coverage</strong> · {list.reduce((n,r)=>n+r.profile.count,0)} recent release families · {list.filter(r=>r.profile.count>=20).length} catalogues with 20+ records</summary>
 <p>These are public release-credit and genre/BPM profiles, not extracted audio. The catalogue weighs recent releases, limits repeated artists and same-day release batches, and keeps imprints separate. The audio target is 20 recent cross-checked authorized recordings from several artists per priority label; adding metadata alone does not meet it.</p>
 <div className="desk-fields"><label>Compare demo<select value={Math.min(trackIndex,Math.max(0,tracks.length-1))} onChange={e=>setTrackIndex(Number(e.target.value))}>{tracks.length?tracks.map((t,i)=><option value={i} key={i}>{t.title||'Demo '+(i+1)}</option>):<option value={0}>No demo imported</option>}</select></label><label>Sort<select value={mode} onChange={e=>setMode(e.target.value as typeof mode)}><option value="fit">Catalogue research fit</option><option value="coverage">Catalogue coverage</option><option value="gap">Audio reference gap</option></select></label></div>
 <label>Find catalogue<input value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Label name"/></label>
 <small>Checked on 28 December 2026. Research fit is a weighted metadata similarity, not a prediction of signing. Acoustic similarity and sample size are displayed separately.</small>
 {visible.map(r=><details className="studio-item-card" key={r.label}><summary><strong>{r.label}</strong> · {r.profile.count} releases · {r.metadata?.genreConflict?'Research only / genre conflict':r.metadata?.score!==null&&r.metadata?.score!==undefined?'Catalogue '+r.metadata.score+'/100':'No genre comparison'} · {r.count}/{target} recent cross-checked audio</summary>
 <p>{r.profile.releaseDays} release days · {r.profile.artistGroups} independent artist groups · {r.profile.medianBpm===null?'Tempo unavailable':r.profile.medianBpm+' median BPM, typical '+r.profile.bpmLow+'–'+r.profile.bpmHigh+' BPM'}</p>
 <p>{r.profile.genreShares.slice(0,4).map(g=>g.name+' '+Math.round(g.share*100)+'%').join(' · ')}</p>
 <small>Genre shares can overlap because a release may have more than one genre. {r.profile.ambiguousBpm>0?r.profile.ambiguousBpm+' unusual tempo entries omitted from tempo range.':''}</small>
 <p>Local semantic profiles: {r.local}; {r.count} recent cross-checked, from {r.groups} independent artist groups. {r.sonic.semanticScore===null?'No measured CLAP similarity for this demo.':'CLAP similarity '+r.sonic.semanticScore+'/100 · '+r.sonic.semanticCount+' local comparisons.'}</p>
 <progress value={Math.min(target,r.count)} max={target} aria-label={r.label+' audio reference coverage'}/>
 <p><strong>{r.gap?('Audio research gap: '+r.gap+' to target'):'Audio reference count target reached — check artist diversity'}</strong></p>
 <details><summary>Reference acquisition candidates · prioritize different artists</summary>
 {catalogueAcquisitionQueue(r.label,catalogue,refs,target,now).map(c=><p key={catalogueFamily(c.label,c.artist,c.title)}><a href={c.url} target="_blank" rel="noreferrer">{c.artist} — {c.title}</a> <small>{c.released} · {c.genres.join(' / ')} · {c.bpm??'—'} BPM{c.imprintUrl&&<> · <a href={c.imprintUrl} target="_blank" rel="noreferrer">Imprint evidence</a></>}</small></p>)}
 <small>Use your own downloaded/purchased music or otherwise authorized files. Import them with Library Scanner to measure audio; these links point only to catalogue pages.</small>
 </details>
 </details>)}
 {!visible.length&&<p>No catalogues match your filter.</p>}
 </details>;
}
