import {normalizeStyle,termsFor} from './styleMatching';
import type {DirectoryEntry} from './outreachDirectory';
import {safeWebUrl} from './labelResearch';
export type WebHit={title:string;url:string;snippet:string};
export type ResearchEvidence={url:string;title:string;kind:'catalogue'|'label-page'|'portal'|'contact'|'other';source:'label-owned domain'|'label platform'|'catalogue platform'|'unconfirmed site';signal:'possible open intake'|'possible closure'|'contact found'|'catalogue evidence'|'unconfirmed';emails:string[];bpm?:number;genres?:string[];checkedAt:string;snippet?:string};
export type Lead={name:string;url:string;kind:ResearchEvidence['kind']};
export const researchKey='artuper.live-label-evidence.v1';
export type EvidenceMap=Record<string,ResearchEvidence[]>;
const hostname=(url:string)=>{try{return new URL(url).hostname.toLowerCase().replace(/^www\./,'')}catch{return ''}};
const platform=(h:string)=>['beatport.com','discogs.com','labelradar.com','bandcamp.com','traxroom.com','label-engine.com','soundcloud.com','instagram.com','facebook.com','ra.co','youtube.com','youtu.be','google.com','bing.com','linktr.ee','linkfire.com','inflyteapp.com','tiktok.com','musicbrainz.org','spotify.com','findmylabels.com','beatportal.com','djmag.nl','djmag.com','getrealmanagement.com','armadamusicpublishing.com','di.fm','traxsource.com','junodownload.com','residentadvisor.net'].some(domain=>h===domain||h.endsWith('.'+domain));
const humanSlug=(s:string)=>{try{return decodeURIComponent(s).replace(/[-_]+/g,' ').replace(/\b\w/g,c=>c.toUpperCase()).trim()}catch{return ''}};
export const publicName=(s:string)=>s.trim().replace(/\s+/g,' ').slice(0,120);
const cleanName=(s:string)=>publicName(s.replace(/\s+(?:[-–—|:]\s*)?(?:Demo Submission Portal|Demo Submissions?|Submit (?:Your )?Demos?|Label(?: Profile)?|Official Website|Beatport|Discogs|Bandcamp|Music|Tracks)\s*$/i,'').replace(/\s*[-–—|:]\s*$/,''));
export function inferLead(hit:WebHit):Lead|null{
  const url=safeWebUrl(hit.url);if(!url)return null;
  const u=new URL(url),h=hostname(url),parts=u.pathname.split('/').filter(Boolean);
  let name='',kind:Lead['kind']='other';
  if(h==='labelradar.com'&&parts[0]==='labels'&&parts[1]){
    name=cleanName(hit.title.split(' - Demo')[0].split(' | ')[0])||humanSlug(parts[1]);kind='portal';
  } else if(h==='beatport.com'&&parts[0]==='label'&&parts[1]){name=humanSlug(parts[1]);kind='catalogue';}
  else if(h==='discogs.com'&&parts[0]==='label'&&parts[1]){name=humanSlug(parts[1].replace(/^\d+-/,''));kind='catalogue';}
  else if(h.endsWith('.bandcamp.com')&&(!parts.length||parts[0]==='music'||parts[0]==='community')){
    name=cleanName(hit.title.replace(/^Music\s*\|\s*/i,'').replace(/['’]s Community$/i,''))||humanSlug(h.split('.')[0]);kind='catalogue';
  } else if(!platform(h)&&/(?:demo|submission|contact|label)/i.test(u.pathname)){
    const parts=hit.title.split(/\s*[|–—]\s*|\s+-\s+/);const named=parts.find(p=>/\b(records?|recordings?|record label|music)\b/i.test(p)&&!/^submit|^send|^demo|^record label/i.test(p));if(named){name=cleanName(named);kind='contact';}
  }
  if(!name||name.length<3||name.length>100||/^(music|tracks|label|demo|submit|profile|records|recordings|labelradar|bandcamp)$/i.test(name))return null;
  return {name,url,kind};
}
export function classifyEvidence(entry:DirectoryEntry,hit:WebHit,now=new Date().toISOString().slice(0,10)):ResearchEvidence|null{
 const url=safeWebUrl(hit.url);if(!url)return null;
 const h=hostname(url),p=new URL(url).pathname.toLowerCase();
 const official=[entry.url].map(hostname).filter(x=>x&&!platform(x));
 const own=official.includes(h)&&!entry.privateResearch;
 const knownPortal=hostname(entry.url)===h&&h==='labelradar.com'&&p.split('/')[2]===new URL(entry.url).pathname.toLowerCase().split('/')[2];
 const bandcampOwned=h.endsWith('.bandcamp.com')&&[entry.url,entry.evidenceUrl].map(hostname).includes(h)&&!entry.privateResearch;
 const portfolio=h==='beatport.com'||h==='discogs.com'||h.endsWith('.bandcamp.com');
 const source:ResearchEvidence['source']=own||bandcampOwned?'label-owned domain':knownPortal?'label platform':portfolio?'catalogue platform':'unconfirmed site';
 const t=hit.title+' '+hit.snippet;
 const nameMatch=normalizeStyle(t).includes(normalizeStyle(entry.name))||own||knownPortal||bandcampOwned;
 if(!nameMatch)return null;
 const closure=/not (?:currently )?(?:accepting|accept) demos|not accepting demos at the moment|submissions (?:are )?(?:temporarily )?(?:closed|paused)|demos (?:are )?(?:closed|paused)|no unsolicited demos|demo (?:intake|submissions?) (?:is|are) closed/i.test(t);
 const demo=/\b(?:send|submit|accept|upload|drop)\b.{0,45}\b(?:demo|track)s?\b|\bdemo\s+(?:submission|policy|form|inbox|email|portal)s?\b|\bdemos?@/i.test(t);
 const catalogue=/\/release\/|\/track\/|\/album\/|\/label\//.test(p)&&portfolio;
 const strong=source==='label-owned domain'||source==='label platform';
 const genreVocabulary=['Acid Techno','Hard Trance','Cinematic Techno','Peak Time Techno','Driving Techno','Hard Techno','Neo Rave','Acid Trance','Tech Trance','Melodic Techno','Hypnotic Techno','Raw Techno','Industrial Techno','Dark Techno','Schranz','Hardgroove','Psy-Techno','Trance','Techno'];
 const genres=genreVocabulary.filter(g=>normalizeStyle(t).includes(normalizeStyle(g)));
 // Narrow extraction: only explicit demo/A&R role addresses in official sources,
 // or an address on a line with an explicit demo submission instruction.
 const emails=strong&&demo&&!closure?[...new Set((t.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)??[]).filter(email=>/^(?:demos?|a[&.]?r|artists?and?repertoire|submissions?)@/i.test(email)||new RegExp('(?:send|submit)\\s+(?:your\\s+)?demos?\\s+(?:to|at)\\s*:?\\s*'+email.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i').test(t)))].slice(0,4):[];
 const bpmMatch=t.match(/\b(\d{2,3})\s*BPM\b/i),bpm=bpmMatch&&+bpmMatch[1]>=60&&+bpmMatch[1]<=220?+bpmMatch[1]:undefined;
 const kind:ResearchEvidence['kind']=knownPortal?'portal':catalogue?'catalogue':demo||closure||/contact|demo/.test(p)?'contact':own?'label-page':'other';
 return {url,title:hit.title,kind,source,signal:closure?'possible closure':demo&&strong?'possible open intake':emails.length?'contact found':catalogue?'catalogue evidence':'unconfirmed',emails,bpm:catalogue?bpm:undefined,genres:catalogue?genres:undefined,checkedAt:now,snippet:hit.snippet};
}
export function verificationQueries(entry:DirectoryEntry,styles:string){
 const name='"'+entry.name.replace(/"/g,'')+'"';
 const host=hostname(entry.url),owned=host&&!platform(host)?' site:'+host:'';
 return [
  {source:'Official intake',query:name+' ("send demos" OR "demo submission" OR "demos@")'+owned},
  {source:'Latest catalogue',query:name+' recent releases '+styles.slice(0,100)+' Beatport Bandcamp BPM'},
  {source:'Current A&R / closure',query:name+' ("demo submissions" OR "A&R" OR "not accepting demos" OR "LabelRadar")'}
 ];
}
export function mergeEvidence(old:ResearchEvidence[],incoming:ResearchEvidence[]){
 const map=new Map(old.map(e=>[e.url,e]));for(const e of incoming)map.set(e.url,e);
 return [...map.values()].sort((a,b)=>Number(b.source==='label-owned domain'||b.source==='label platform')-Number(a.source==='label-owned domain'||a.source==='label platform')||a.url.localeCompare(b.url)).slice(0,30);
}
export function evidenceSummary(rows:ResearchEvidence[]){const strong=rows.filter(r=>r.source==='label-owned domain'||r.source==='label platform');return strong.some(r=>r.signal==='possible closure')?'Possible closure — check':strong.some(r=>r.signal==='possible open intake')?'Official-source intake evidence — review':rows.some(r=>r.signal==='possible closure')?'Unconfirmed closure signal':rows.length?'Research evidence — not confirmed':'Not checked';}
export function readEvidence():EvidenceMap{try{return JSON.parse(localStorage.getItem(researchKey)??'{}')??{}}catch{return {}}}
export function writeEvidence(rows:EvidenceMap){try{localStorage.setItem(researchKey,JSON.stringify(Object.fromEntries(Object.entries(rows).map(([k,v])=>[k,v.map(({snippet,...row})=>row)]))));return true;}catch{return false;}}
export async function runSearch(key:string,query:string,signal:AbortSignal):Promise<WebHit[]>{
 const response=await fetch('/api/research/search',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+key.trim()},body:JSON.stringify({query}),signal});
 const json=await response.json().catch(()=>({error:'Research adapter is not deployed.'}));
 if(!response.ok||!Array.isArray(json.results))throw new Error(json.error||'Research request failed.');
 return json.results.filter((r:WebHit)=>typeof r.title==='string'&&typeof r.snippet==='string'&&safeWebUrl(r.url));
}
export function metadataFit(style:string,referenceText:string,demoBpm?:number,refBpm?:number){
 const terms=termsFor(style),text=normalizeStyle(referenceText),documented=terms.filter(t=>t.length>=5&&text.includes(t));
 const proximity=demoBpm&&refBpm&&Number.isFinite(demoBpm)&&Number.isFinite(refBpm)?Math.abs(demoBpm-refBpm):undefined;
 return {documented,proximity};
}

export function rankMetadataLabels(tracks:readonly {style:string;bpm?:number}[],evidence:EvidenceMap){return Object.entries(evidence).flatMap(([label,rows])=>{const refs=rows.filter(r=>r.kind==='catalogue'&&r.source!=='unconfirmed site'&&(r.genres?.length||r.bpm));const known=tracks.filter(t=>t.style.trim()||t.bpm);const matches=known.map(t=>{const scores=refs.flatMap(r=>{const fit=metadataFit(t.style,(r.genres??[]).join(' '),t.bpm,r.bpm);return fit.documented.length?[Math.round(70+(fit.proximity===undefined?0:30*Math.max(0,1-fit.proximity/20)))]:[]});return scores.length?Math.max(...scores):0;});return refs.length&&known.length&&matches.some(Boolean)?[{label,score:Math.round(matches.reduce((s,v)=>s+v,0)/known.length),references:refs.length,matched:matches.filter(Boolean).length}]:[];}).sort((a,b)=>b.score-a.score);}
