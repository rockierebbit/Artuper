import {rankDemoPack,type PackResult} from './demoPackRanking';
import {labelProfile} from './labelIntelligence';
import {safeWebUrl} from './labelResearch';
import {blankNotes,createPitch,gmailDraft,labelRules,type PitchCampaign,type PitchNotes} from './labelPitch';
import type {DirectoryEntry} from './outreachDirectory';

export type GuideTrack={title:string;bpm?:number;waveform:number[];duration:number;link:string};
export type GuideState={artist:string;tracks:GuideTrack[];lead:number;playlist:string;styles:string[];chosen:string[];drafts:Record<string,string>;sent:Record<string,string>;step:number};
export const blankGuide=():GuideState=>({artist:'',tracks:[],lead:0,playlist:'',styles:[],chosen:[],drafts:{},sent:{},step:0});
export const guideKey='artuper.guide.v1';
export const steps=['Tracks','Sound','Labels','Links','Send'];
export const styleGroups:[string,string[]][]=[
  ['Techno',['Acid Techno','Cinematic Techno','Dark Techno','Hard Techno','Hardgroove','Hypnotic Techno','Industrial Techno','Melodic Techno','Peak Time Techno','Raw Techno']],
  ['Trance',['Hard Trance','Tech Trance','Acid Trance','Progressive Trance','Uplifting Trance','Psy-Trance']],
  ['Harder',['Neo Rave','Hard Bounce','Hard House','Schranz','Hardstyle']],
  ['House and breaks',['Melodic House','Progressive House','Tech House','Progressive Breaks']],
];
const tierOrder:Record<string,number>={Flagship:0,Established:1,Specialist:2,Developing:3};
const tierText:Record<string,string>={Flagship:'Top of the scene',Established:'Well established',Specialist:'Respected in its niche',Developing:'Small and growing'};
export const tierLabel=(entry:DirectoryEntry)=>tierText[labelProfile(entry)?.tier??'']??'';

/** Labels a beginner can act on now: documented style fit and a listed way to submit. */
export function guideLabels(state:GuideState):PackResult[]{
  const style=state.styles.join(' / ');
  if(!style||!state.tracks.length)return [];
  const bpm=state.tracks[state.lead]?.bpm;
  return rankDemoPack(state.tracks.map(t=>({title:t.title,style,confirmed:true})),'Label')
    .filter(r=>{
      const rules=labelRules(r.entry);
      return r.fit!=='loose'&&r.entry.route==='submission'&&rules.min<=state.tracks.length&&(!rules.minBpm||!!bpm&&bpm>=rules.minBpm);
    })
    .sort((a,b)=>Number(a.fit!=='strong')-Number(b.fit!=='strong')||b.styles.length-a.styles.length||(tierOrder[labelProfile(a.entry)?.tier??'']??9)-(tierOrder[labelProfile(b.entry)?.tier??'']??9));
}
const list=(v:string[])=>v.length>1?v.slice(0,-1).join(', ')+' and '+v.at(-1):v[0]??'';
export const reason=(row:PackResult)=>'Lists '+list(row.styles.map(s=>s.toLowerCase()))+(row.relatedStyles.length?', and is close to '+list(row.relatedStyles.map(s=>s.toLowerCase())):'')+'.';

const inOrder=(state:GuideState)=>[state.lead,...state.tracks.map((_,i)=>i).filter(i=>i!==state.lead)];
/** Some labels take one track per form. They get the lead track and a line saying there are more. */
export const oneAtATime=(entry:DirectoryEntry)=>labelRules(entry).individual||/one form per track/i.test(entry.guidance);
/** Tracks sent to this label, lead first. Extra tracks are included once there is a way to hear them. */
export function trackOrder(state:GuideState,entry:DirectoryEntry){
  const rules=labelRules(entry),order=inOrder(state);
  if(oneAtATime(entry))return order.slice(0,1);
  const wholePlaylist=!!safeWebUrl(state.playlist)&&state.tracks.length<=rules.max;
  return order.slice(0,rules.max).filter((i,at)=>at<rules.min||wholePlaylist||!!safeWebUrl(state.tracks[i].link));
}
export function linkProblem(state:GuideState,entries:DirectoryEntry[]){
  const bad=state.tracks.find(t=>t.link.trim()&&!safeWebUrl(t.link));
  if(bad)return 'The link for '+bad.title+' is not a full web address. Paste it starting with https://';
  if(state.playlist.trim()&&!safeWebUrl(state.playlist))return 'The playlist link is not a full web address. Paste it starting with https://';
  for(const entry of entries){
    if(labelRules(entry).upload)continue;
    const missing=inOrder(state).slice(0,labelRules(entry).min).find(i=>!safeWebUrl(state.tracks[i].link));
    if(missing!==undefined)return 'Add a link for '+state.tracks[missing].title+'. '+entry.name+' needs it.';
  }
  return '';
}
export function destination(entry:DirectoryEntry){
  return entry.contactHint??{channel:'form' as const,value:entry.url,source:entry.url};
}
export function guideNotes(state:GuideState,entry:DirectoryEntry,checked:boolean):PitchNotes{
  const to=destination(entry);
  return {...blankNotes(),selection:trackOrder(state,entry),routeChecked:checked,contactType:to.channel,contactValue:to.value,contactSource:to.source,
    followupAllowed:!/avoid follow-up|do not follow|no follow-up/i.test(entry.guidance+' '+(labelProfile(entry)?.caution??''))};
}
export function guideMessage(state:GuideState,entry:DirectoryEntry){
  const campaign:PitchCampaign={artist:state.artist,bio:'',playlist:'',unreleased:true,tracks:state.tracks.map(t=>({title:t.title,style:state.styles.join(' / '),confirmed:true,bpm:t.bpm,link:t.link}))};
  const notes=guideNotes(state,entry,true),order=notes.selection;
  const words=['no','one','two','three'],total=state.tracks.length;
  if(order.length===1){
    const draft=createPitch(campaign,notes,entry);
    if(total===1)return draft;
    const more='I have '+words[total-1]+' more finished '+(total===2?'track':'tracks')+' in the same style, if you’d like to hear '+(total===2?'it':'them')+'.\n\n';
    const at=draft.body.lastIndexOf('If it feels');
    return {...draft,body:draft.body.slice(0,at)+more+draft.body.slice(at)};
  }
  const count=words[order.length],[lead,...rest]=order.map(i=>state.tracks[i]);
  const playlist=order.length===total?safeWebUrl(state.playlist):'';
  const separate=!playlist||labelRules(entry).min>1;
  const styles=list(state.styles.map(x=>x.toLowerCase()));
  const shared=entry.exactStyles.find(v=>state.styles.some(x=>x.toLowerCase()===v.toLowerCase()));
  const body=['Hi '+entry.name+' team,','','I’m '+state.artist.trim()+'. I have '+count+' finished, unreleased tracks I’d love you to hear.',
    state.styles.length>1?'They blend '+styles+'.':'I’d describe them as '+styles+'.',
    ...(shared?['Given the '+shared.toLowerCase()+' side of your catalogue, I wondered if one of them might be a fit.']:[]),'',
    'Start with “'+lead.title+'”'+(safeWebUrl(lead.link)?': '+safeWebUrl(lead.link):''),
    ...(separate?rest.filter(t=>safeWebUrl(t.link)).map(t=>t.title+': '+safeWebUrl(t.link)):[]),
    ...(playlist?['All '+count+' in one playlist: '+playlist]:[]),'',
    'If one of them feels right for the label, I’d love to hear what you think.','','Thanks,',state.artist.trim()].join('\n');
  return {subject:state.artist.trim()+' – '+order.length+' unreleased tracks',body};
}
export function openTarget(state:GuideState,entry:DirectoryEntry,subject:string,body:string){
  const to=destination(entry);
  if(to.channel==='email')return {label:'Open email draft in Gmail',url:gmailDraft(guideNotes(state,entry,true),subject,body)};
  return {label:'Open submission page',url:safeWebUrl(to.value)};
}
export const cleanTitle=(name:string)=>name.replace(/\.[^.]+$/,'').replace(/^.*\s[-–]\s/,'').trim();
export function readGuide():GuideState{
  try{const v=JSON.parse(localStorage.getItem(guideKey)??'null');return v&&Array.isArray(v.tracks)&&Array.isArray(v.styles)&&Array.isArray(v.chosen)?{...blankGuide(),...v}:blankGuide();}catch{return blankGuide();}
}
