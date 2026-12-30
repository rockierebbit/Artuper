import type {DirectoryEntry} from './outreachDirectory';
import {safeWebUrl} from './labelResearch';
import {normalizeStyle} from './styleMatching';
import type {AcousticProfile} from './acousticMatch';
import type {RadarClip} from './radarClip';
export type PitchTrack={story?:string;title:string;style:string;psyFocus?:'main'|'influence'|'exclude';confirmed:boolean;bpm?:number;link?:string;acoustic?:AcousticProfile;radarClips?:RadarClip[]};
export type PitchCampaign={artist:string;bio:string;playlist:string;tracks:PitchTrack[];unreleased:boolean};
export type PitchTone='direct'|'warm'|'brief';
export type PitchNotes={includePack?:boolean;recipient:string;reference:string;referenceUrl:string;observation:string;confirmed:boolean;personalLine:string;tone:PitchTone;selection:number[];routeChecked:boolean;exclusiveClear:boolean;contactType?:'email'|'form'|'instagram';contactValue?:string;contactSource?:string;routeCheckedAt?:string;followupAllowed?:boolean};
export const campaignKey='artuper.label-desk.campaign.v1';
export const notesKey='artuper.label-desk.notes.v1';
export const blankCampaign=():PitchCampaign=>({artist:'',bio:'',playlist:'',tracks:[{title:'',style:'',confirmed:false}],unreleased:true});
export const blankNotes=():PitchNotes=>({recipient:'',reference:'',referenceUrl:'',observation:'',confirmed:false,personalLine:'',tone:'direct',selection:[],routeChecked:false,exclusiveClear:false});
export function validContact(n:PitchNotes){return n.contactType==='email'?/^[A-Z0-9._+%-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(n.contactValue??'')&&!!safeWebUrl(n.contactSource??''):!!safeWebUrl(n.contactValue??'')&&!!safeWebUrl(n.contactSource??'');}
export function labelRules(entry:DirectoryEntry){
  const n=normalizeStyle(entry.name),g=entry.guidance.toLowerCase();
  const exclusive=/exclusive demos|no simultaneous|do not send simultaneously|exclusivity|unreleased and exclusive/.test(g)||n==='cryptrecords';
  const individual=entry.url.includes('labelradar.com/')||/upload .*individually|single (?:track|mp3|file)|one (?:finished unreleased |finished |unreleased )?track|individual track upload/.test(g)||n==='codexrecordings';
  const upload=entry.url.startsWith('https://traxroom.com/d/')||entry.url.includes('labelradar.com/')||/upload|no streaming links/i.test(g)&&individual||n==='codexrecordings'||n==='hackedrecords';
  const min=/at least two|minimum two/.test(g)?2:1;
  const max=individual?1:n==='suracido'?2:/maximum (?:four|4)|up to (?:four|4)/.test(g)?4:/maximum (?:three|3)|up to (?:three|3)/.test(g)?3:10;
  return {exclusive,individual,upload,min,max,minBpm:n==='rewastedrecords'?150:0,research:entry.route!=='submission'};
}
export function selectedTracks(c:PitchCampaign,n:PitchNotes,entry:DirectoryEntry){
  const indexes=n.selection.length?n.selection:(labelRules(entry).individual?[0]:c.tracks.map((_,i)=>i));
  return indexes.filter((v,i)=>Number.isInteger(v)&&v>=0&&v<c.tracks.length&&indexes.indexOf(v)===i).map(i=>c.tracks[i]).filter(t=>t.title.trim());
}
const trim=(v:string)=>v.trim().replace(/\s+/g,' ');
export function pitchWarnings(c:PitchCampaign,n:PitchNotes,entry:DirectoryEntry){
  const rules=labelRules(entry),tracks=selectedTracks(c,n,entry),warnings:string[]=[];
  if(entry.intakeStatus==='closed')warnings.push('Published intake is closed (checked '+(entry.checkedAt??'recently')+'). Do not send until the directory is updated with a reopening.');
  if(!c.artist.trim())warnings.push('Enter your artist name.');
  if(!c.unreleased)warnings.push('Confirm every selected track is unreleased before submitting to a demo inbox.');
  if(!tracks.length)warnings.push('Enter and select at least one track.');
  if(tracks.some(t=>!t.confirmed||!t.style.trim()))warnings.push('Confirm the selected tracks’ styles before describing them in your pitch.');
  if(rules.research&&!n.routeChecked)warnings.push('A current demo route has not been verified. Research first; do not send to a generic address.');
  if(!rules.research&&!n.routeChecked)warnings.push('Check the current official submission instructions before sending.');
  if(n.routeChecked&&!validContact(n))warnings.push('Record the explicit destination and official source before marking ready or sent.');
  if(/oneirosrecords/.test(normalizeStyle(entry.name))){if(!c.bio.trim())warnings.push('Oneiros requests a short artist biography.');if(tracks.some(t=>!safeWebUrl(t.link??'')))warnings.push('Oneiros requests separate private SoundCloud links to at least two tracks.');}
  if(rules.individual&&!rules.upload&&tracks.some(t=>!safeWebUrl(t.link??'')))warnings.push('This label needs a single-track listening link.');
  if(rules.exclusive&&!n.exclusiveClear)warnings.push('Exclusive intake: do not submit while these tracks are under consideration elsewhere.');
  if(tracks.length<rules.min||tracks.length>rules.max)warnings.push('This route calls for '+(rules.individual?'one individual track':rules.min+'–'+rules.max+' tracks')+'.');
  if(rules.minBpm&&tracks.some(t=>!t.bpm||t.bpm<rules.minBpm))warnings.push('Listed minimum is '+rules.minBpm+' BPM. Confirm tempo or skip this label.');
  if(!rules.upload&&!rules.individual&&!safeWebUrl(c.playlist)&&tracks.some(t=>!safeWebUrl(t.link??'')))warnings.push('Add a valid listening link for the selected tracks.');
  if(!rules.upload&&!rules.individual&&tracks.length!==c.tracks.filter(t=>t.title.trim()).length&&tracks.some(t=>!safeWebUrl(t.link??'')))warnings.push('Subset selected: add individual listening links rather than linking the whole playlist.');
  if(n.reference.trim()&&(!n.confirmed||!safeWebUrl(n.referenceUrl)||!n.observation.trim()))warnings.push('A reference is only used when you verify its source and add your own concrete observation.');
  if(n.includePack&&!rules.individual&&!rules.upload&&(!safeWebUrl(c.playlist)||!safeWebUrl(tracks[0]?.link??'')||c.tracks.length>rules.max||c.tracks.some(t=>!t.confirmed||!t.title.trim())||rules.exclusive||normalizeStyle(entry.name)==='oneirosrecords'))warnings.push('Check the lead link and playlist, or disable playlist sharing for restricted labels.');
  return warnings;
}
export function createPitch(c:PitchCampaign,n:PitchNotes,entry:DirectoryEntry){
  const tracks=selectedTracks(c,n,entry),rules=labelRules(entry),artist=trim(c.artist);
  const title=tracks.length===1?trim(tracks[0].title):tracks.length+' demos';
  const subject=artist+' – '+title+(tracks.length===1?' (demo)':'');
  if(!artist||!tracks.length)return {subject:'',body:''};
  const styles=[...new Set(tracks.filter(t=>t.confirmed).flatMap(t=>t.style.split(/[;,/]/).map(trim).filter(Boolean)))].slice(0,4);
  const style=styles.length>1?styles.slice(0,-1).join(', ')+' and '+styles.at(-1):styles[0]??'';
  const greeting=n.recipient.trim()?'Hi '+trim(n.recipient)+',':'Hi '+entry.name+' team,';
  const item=tracks.length===1?'a '+(c.unreleased?'new, unreleased':'new')+' track, '+trim(tracks[0].title):tracks.length+' '+(c.unreleased?'unreleased ':'')+'tracks';
  const intro=tracks.length===1&&n.tone==='direct'?'I’m '+artist+'. I’d like to share “'+trim(tracks[0].title)+'” with you'+(c.unreleased?' before it’s released.':'.'):n.tone==='warm'?'I’m '+artist+'. I’ve been working on '+item+'.':'I’m '+artist+' — I have '+item+' I’d love to share with you.';
  const reference=n.confirmed&&safeWebUrl(n.referenceUrl)&&n.reference.trim()&&n.observation.trim()?trim(n.observation):'';
  // Use only artist-authored observations, never turn a catalogue tag into a claim of having listened.
  const compatible=entry.exactStyles.find(s=>styles.some(t=>normalizeStyle(t)===normalizeStyle(s)));
  const reason=trim(n.personalLine)||reference||(compatible?'Given the '+compatible.toLowerCase()+' side of your catalogue, I wondered if this might be a fit.':'');
  const story=tracks.length===1 && typeof tracks[0].story==='string' ? trim(tracks[0].story).slice(0,320) : '';
  const description=story || (styles.length===1?'I’d describe '+(tracks.length===1?'it':'them')+' as '+style.toLowerCase()+'.':style?((tracks.length===1?'It blends ':'The tracks blend ')+style.toLowerCase()+'.'):'');
  const body=[greeting,'',intro, ...(n.tone!=='brief'&&c.bio.trim()?[trim(c.bio)]:[]), ...(description?[description]:[]), ...(reason?[reason]:[]),''];
  const all=tracks.length===c.tracks.filter(t=>t.title.trim()).length;
  if(entry.url.startsWith('https://traxroom.com/d/')){ /* file supplied directly */ }else if(rules.individual){
    const link=/no streaming links/i.test(entry.guidance)?'':safeWebUrl(tracks[0].link??'');
    if(link)body.push(link,'');
  }else if(n.includePack&&!rules.upload&&tracks[0].link&&safeWebUrl(c.playlist)){body.push(trim(tracks[0].title)+' — '+safeWebUrl(tracks[0].link),'','The other demos are here if you’d like to hear more.',safeWebUrl(c.playlist),'');
  }else if(all&&safeWebUrl(c.playlist)&&normalizeStyle(entry.name)!=='oneirosrecords'){body.push(safeWebUrl(c.playlist),'');}
  else {const links=tracks.filter(t=>safeWebUrl(t.link??'')).map(t=>trim(t.title)+': '+safeWebUrl(t.link??''));if(links.length)body.push(...links,'');}
  body.push(tracks.length===1?'Would you consider it for '+entry.name+'?':'If one of them feels right for the label, I’d love to hear what you think.', '', 'Thanks,',artist);
  return {subject,body:body.join('\n')};
}
export function followUp(c:PitchCampaign,entry:DirectoryEntry,n:PitchNotes){
  return ['Hi '+(trim(n.recipient)||entry.name+' team')+',','','Just checking in on the demo'+(selectedTracks(c,n,entry).length===1?'':'s')+' I sent over. No worries if you haven’t had time to listen.','','Thanks again,',trim(c.artist)].join('\n');
}

/** One recipient per user action. No CC, BCC or background dispatch. */
export function gmailDraft(notes:PitchNotes,subject:string,body:string){
 if(!notes.routeChecked||notes.contactType!=='email'||!validContact(notes)||!subject.trim()||!body.trim()||/[\r\n]/.test(subject))return '';
 const params=new URLSearchParams({view:'cm',fs:'1',to:notes.contactValue!,su:subject,body});
 return 'https://mail.google.com/mail/?'+params.toString();
}

export function singleMail(to:string,subject:string,body:string){
 if(!/^[A-Z0-9._+%-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(to)||/[\r\n]/.test(subject)||!subject.trim()||!body.trim())throw Error('Check the recipient and subject.');
 const encode=(text:string)=>btoa(Array.from(new TextEncoder().encode(text),v=>String.fromCharCode(v)).join(''));
 const raw=encode(['To: '+to,'Subject: =?UTF-8?B?'+encode(subject)+'?=','MIME-Version: 1.0','Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',encode(body).match(/.{1,76}/g)!.join('\r\n')].join('\r\n'));
 return raw.replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}

type CatalogueItem = {label:string;sourceLabel?:string;artist:string;title:string;url:string;genres:string[];released:string};
export function catalogueSuggestion(label:string, tracks:PitchTrack[], releases:CatalogueItem[]){
  const styles=new Set(tracks.filter(t=>t.confirmed).flatMap(t=>t.style.split(/[;,/]/).map(normalizeStyle)).filter(Boolean));
  if(!styles.size)return;
  const matches=releases.flatMap(r=>{
    if(r.label!==label || (r.sourceLabel && r.sourceLabel!==label) || !safeWebUrl(r.url)
       || !r.artist?.trim() || !r.title?.trim() || !Array.isArray(r.genres))return [];
    const tags=r.genres.filter(g=>typeof g==='string').map(normalizeStyle);
    const genre=r.genres.find(g=>typeof g==='string' && styles.has(normalizeStyle(g)))
      || (tags.includes('peaktime') && tags.includes('driving') && styles.has('peaktimetechno') ? 'Peak Time Techno' : '');
    if(!genre)return [];
    const reference=trim(r.artist)+' — '+trim(r.title);
    return [{reference,referenceUrl:r.url,genre, released:r.released||'',
      observation:'Your release of “'+trim(r.title)+'” by '+trim(r.artist)+' caught my eye when I was looking for a home for '+(tracks.length===1?'this track.':'these demos.')}];
  });
  return matches.sort((a,b)=>b.released.localeCompare(a.released))[0];
}
