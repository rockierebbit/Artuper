import type {PitchCampaign,PitchTrack} from './labelPitch';
import {validProfile} from './libraryImport';
import {normalizeStyle} from './styleMatching';
import type {RadarClip} from './radarClip';
const format='artuper-demo-profiles-v1';
const clean=(v:unknown,n=180)=>typeof v==='string'?v.trim().slice(0,n):'';
const bpm=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=40&&v<=250;
const score=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100;
function clipValid(c:RadarClip,duration:number){return !!c&&Number.isFinite(c.start)&&c.start>=0&&c.end<=duration+.001&&Math.abs(c.end-c.start-20)<.001&&score(c.score)&&(c.openingScore===undefined||score(c.openingScore))&&(c.sustainScore===undefined||score(c.sustainScore));}
type ProfileTrack=Pick<PitchTrack,'title'|'style'|'bpm'|'acoustic'|'radarClips'>;
export function exportDemoProfiles(c:PitchCampaign){
 return JSON.stringify({format,artist:c.artist,tracks:c.tracks.filter(t=>t.title.trim()&&t.acoustic?.active).map(({title,style,bpm,acoustic,radarClips})=>({title,style,bpm,acoustic,radarClips}))},null,2);
}
export function parseDemoProfiles(content:string):{artist:string;tracks:ProfileTrack[]}{
 if(content.length>2_000_000)throw new Error('Demo profile backup is too large.');
 const d=JSON.parse(content),artist=clean(d?.artist);
 if(d?.format!==format||!artist||!Array.isArray(d.tracks)||!d.tracks.length||d.tracks.length>30)throw new Error('Invalid Artuper demo profile backup.');
 const keys=new Set<string>();
 const tracks=d.tracks.map((t:ProfileTrack)=>{
  if(!t||!clean(t.title)||keys.has(normalizeStyle(t.title))||!t.acoustic||!validProfile(t.acoustic)||t.bpm!==undefined&&!bpm(t.bpm)||t.radarClips!==undefined&&(!Array.isArray(t.radarClips)||t.radarClips.length>3||!t.radarClips.every(c=>clipValid(c,t.acoustic!.duration))))throw new Error('Invalid or duplicate demo profile.');
  keys.add(normalizeStyle(t.title));
  return {title:clean(t.title),style:clean(t.style,300),bpm:t.bpm,acoustic:t.acoustic,radarClips:t.radarClips??[]};
 });
 return {artist,tracks};
}
export function mergeDemoProfiles(c:PitchCampaign,d:ReturnType<typeof parseDemoProfiles>,replaceMeasured=false):{campaign:PitchCampaign;added:number;updated:number}{
 if(c.artist.trim()&&normalizeStyle(c.artist)!==normalizeStyle(d.artist))throw new Error('Backup belongs to a different artist. Use the matching artist campaign.');
 const tracks=c.tracks.filter(t=>t.title.trim());let added=0,updated=0;
 for(const t of d.tracks){
  const i=tracks.findIndex(x=>normalizeStyle(x.title)===normalizeStyle(t.title));
  if(i<0){tracks.push({...t,confirmed:false});added++;}
  else if(replaceMeasured||!tracks[i].acoustic?.active||!tracks[i].acoustic?.semantic&&t.acoustic?.semantic){const old=tracks[i];tracks[i]={...old,acoustic:t.acoustic,radarClips:t.radarClips,bpm:old.bpm??t.bpm,style:old.style||t.style};updated++;}
 }
 return {campaign:{...c,artist:c.artist||d.artist,tracks},added,updated};
}
