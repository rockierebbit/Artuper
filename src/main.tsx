import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';
function App(){
 const [track,setTrack]=useState<File|null>(null);
 const [artist,setArtist]=useState('');
 const [budget,setBudget]=useState('0');
 const [channel,setChannel]=useState('Meta');
 const [draft,setDraft]=useState(false);
 return <main><header><strong>artuper.</strong><span>Prototype · No live advertising</span></header><h1>Grow real fans.</h1><p>Build your next music campaign.</p><section><h2>01 / Your release</h2><label>Artist<input value={artist} onChange={e=>{setArtist(e.target.value);setDraft(false)}} placeholder="Artist name"/></label><label>Audio file<input type="file" accept="audio/*,.wav,.mp3,.flac" onChange={e=>{setTrack(e.target.files?.[0]??null);setDraft(false)}}/></label><p>{track?track.name+' · '+(track.size/1048576).toFixed(1)+' MB · selected locally':'No track selected'}</p><small>Audio analysis is not connected yet. Files are not uploaded.</small></section><section><h2>02 / Campaign draft</h2><label>Channel<select value={channel} onChange={e=>{setChannel(e.target.value);setDraft(false)}}><option>Meta</option><option>YouTube</option></select></label><label>Total budget (PLN)<input type="number" min="0" max="100000" value={budget} onChange={e=>{setBudget(e.target.value);setDraft(false)}}/></label><button disabled={!track||!artist.trim()||!budget||!Number.isFinite(Number(budget))||Number(budget)<0||Number(budget)>100000} onClick={()=>setDraft(true)}>Preview campaign draft</button>{draft&&<p role="status">{artist} · {track?.name} · {channel} · PLN {Number(budget).toFixed(2)}. Local preview only; nothing launched or saved.</p>}</section><section><h2>03 / Fan acquisition</h2><p>No campaign data yet.</p><small>Qualified visits, conversions and consent-based fan acquisition will appear after integrations are connected.</small></section></main>
}
createRoot(document.getElementById('root')!).render(<App/>);