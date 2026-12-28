import {normalizeStyle} from './styleMatching';
import {labelKey,type AcousticReference,type AcousticProfile} from './acousticMatch';
import {validSemantic} from './semanticAudio';
import type {ReleaseReference} from './catalogueVibe';
export const AUDIO_FILE=/\.(mp3|wav|flac|aiff?|m4a|aac|ogg|opus|alac)$/i;
export const MAX_LIBRARY_FILES=500;
export type FileTags={title?:string;artist?:string;label?:string;date?:string;trackUrl?:string};
export type ReferenceDraft={title:string;artist:string;label:string;released:string;url:string;source:'catalogue'|'file-tags'|'filename'|'manual'};
const clean=(v:string|undefined)=>typeof v==='string'?v.trim().slice(0,300):'';
export const titleKey=(title:string)=>normalizeStyle(title.replace(/\s*[([–-]?\s*(?:original mix|extended mix|radio edit|extended version)\s*[)\]]?$/i,''));
export function beatportTrackUrl(value:unknown){
 try{if(typeof value!=='string')return '';const url=new URL(value);return url.protocol==='https:'&&['www.beatport.com','beatport.com'].includes(url.hostname)&&!url.username&&!url.password&&!url.port&&/^\/track\/[^/]+\/\d+\/?$/.test(url.pathname)?url.origin+url.pathname:'';}catch{return ''}
}
const safeDate=(value?:string)=>value&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))?value:'';
export const referenceIdentity=(label:string,artist:string,title:string)=>[labelKey(label),normalizeStyle(artist),titleKey(title)].join(':');
export function resolveDraft(filename:string,tags:FileTags,labels:readonly string[],catalogue:readonly ReleaseReference[]):ReferenceDraft{
 const stem=filename.replace(/\.[^.]+$/,'').replace(/^\d{1,4}\s*[-_. ]+/,''),parts=stem.split(/\s+[-–—]\s+/),title=clean(tags.title)||clean(parts.length>1?parts.slice(1).join(' - '):stem),artist=clean(tags.artist)||clean(parts.length>1?parts[0]:'');
 const fromTag=clean(tags.label);const candidates=artist?catalogue.filter(r=>titleKey(r.title)===titleKey(title)&&normalizeStyle(r.artist)===normalizeStyle(artist)&&(!fromTag||labelKey(r.label)===labelKey(fromTag))):[];
 const keys=new Set(candidates.map(r=>referenceIdentity(r.label,r.artist,r.title)));
 if(candidates.length&&keys.size===1){const r=candidates[0];return {title:r.title,artist:r.artist,label:r.label,released:r.released,url:r.url,source:'catalogue'}}
 const canonical=labels.find(l=>labelKey(l)===labelKey(fromTag))||fromTag;
 return {title,artist,label:canonical,released:safeDate(tags.date),url:fromTag?beatportTrackUrl(tags.trackUrl):'',source:fromTag?'file-tags':'filename'};
}
export async function inspectFileTags(file:File):Promise<FileTags>{
 const {parseBlob}=await import('music-metadata');
 const {common,native}=await parseBlob(file,{skipCovers:true,duration:false});
 const custom=new Map<string,string>();
 for(const t of Object.values(native).flat())if(typeof t.value==='string'&&/^TXXX:/i.test(t.id))custom.set(t.id.slice(5).toLowerCase(),t.value);
 // ID3 custom tags vary in case. A tag is a proposal, not independent catalogue verification.
 return {title:common.title,artist:common.artist??common.artists?.join(', '),label:custom.get('label')??common.label?.[0],date:custom.get('release_time')??common.releasedate??common.originaldate??common.date,trackUrl:beatportTrackUrl(custom.get('track_url'))};
}
export function mergeReference(rows:readonly AcousticReference[],incoming:AcousticReference):AcousticReference[]{
 const id=referenceIdentity(incoming.label,incoming.artist??'',incoming.title);
 const index=rows.findIndex(r=>referenceIdentity(r.label,r.artist??'',r.title)===id);
 if(index<0)return [...rows,incoming];
 const old=rows[index];
 const replacement={...incoming,id:old.id,profile:!incoming.profile.semantic&&old.profile.semantic?old.profile:incoming.profile,url:incoming.url||old.url,released:incoming.released||old.released};
 return rows.map((r,i)=>i===index?replacement:r);
}
function safeUrl(s:unknown){if(s==='')return true;try{return typeof s==='string'&&s.length<2000&&new URL(s).protocol==='https:'}catch{return false}}
export function validProfile(p:AcousticProfile){return p?.version===1&&p.active===true&&typeof p.tempoReliable==='boolean'&&(p.bpm===null||Number.isFinite(p.bpm)&&p.bpm>=35&&p.bpm<=300)&&(!p.tempoAlternatives||Array.isArray(p.tempoAlternatives)&&p.tempoAlternatives.length<=4&&p.tempoAlternatives.every(n=>Number.isFinite(n)&&n>=55&&n<=220))&&Array.isArray(p.bands)&&p.bands.length===3&&p.bands.every(x=>Number.isFinite(x)&&x>=0&&x<=100)&&[p.dynamicRange,p.contrast,p.duration].every(Number.isFinite)&&p.dynamicRange>=0&&p.dynamicRange<=60&&p.contrast>=0&&p.contrast<=1&&p.duration>=10&&(!p.texture||Array.isArray(p.texture.spectrum)&&p.texture.spectrum.length===8&&[...p.texture.spectrum,p.texture.flatness,p.texture.tonalFocus,p.texture.pulse,p.texture.transients].every(n=>Number.isFinite(n)&&n>=0&&n<=1.00001))&&(!p.semantic||validSemantic(p.semantic))}
export function importReferenceBackup(content:string):AcousticReference[]{
 const data=JSON.parse(content);if(data?.format!=='artuper-acoustic-library-v1'||!Array.isArray(data.references)||data.references.length>MAX_LIBRARY_FILES)throw new Error('Invalid Artuper library backup.');
 return data.references.map((r:AcousticReference)=>{
  if(!r||!clean(r.label)||!clean(r.title)||!safeUrl(r.url)||!validProfile(r.profile))throw new Error('Backup contains an invalid audio reference.');
  return {id:clean(r.id)||crypto.randomUUID(),label:clean(r.label),title:clean(r.title),artist:clean(r.artist)||undefined,released:safeDate(r.released)||undefined,url:r.url,profile:r.profile};
 });
}
export function makeReferenceBackup(rows:readonly AcousticReference[]){return JSON.stringify({format:'artuper-acoustic-library-v1',references:rows},null,2)}
