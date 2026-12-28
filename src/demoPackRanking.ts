import {findOutreach,type DirectoryEntry,type OutreachKind} from './outreachDirectory';
import {normalizeStyle,termsFor} from './styleMatching';
import {csvCell} from './labelExport';
import {labelIntelColumns,labelIntelValues} from './labelIntelligence';

export type PackTrack={title:string;style:string;confirmed:boolean};
export type PackMatch={match:0|1|3;tag:string;basis:string};
export type PackResult={entry:DirectoryEntry;tracks:PackMatch[];coverage:number;direct:number;score:number;styles:string[];relatedStyles:string[];fit:PackFit};
export type PackFit='strong'|'good'|'loose';
/** Artist styles the catalogue itself documents. Neighbouring genres never count here. */
export function styleEvidence(entry:DirectoryEntry,tracks:readonly PackTrack[]){
  const wanted=new Set(tracks.flatMap(t=>t.style.trim()?termsFor(t.style):[]));
  const pick=(values:readonly string[])=>[...new Map(values.filter(v=>wanted.has(normalizeStyle(v))).map(v=>[normalizeStyle(v),v])).values()];
  const styles=pick(entry.exactStyles),known=new Set(styles.map(normalizeStyle));
  return {styles,relatedStyles:pick(entry.relatedStyles??[]).filter(v=>!known.has(normalizeStyle(v)))};
}
export function packFit(styles:number,related:number):PackFit{
  return styles>=2||styles===1&&related>=1?'strong':styles===1?'good':'loose';
}
const fitOrder:Record<PackFit,number>={strong:0,good:1,loose:2};
export function rankDemoPack(tracks:readonly PackTrack[],kind:OutreachKind,imported:DirectoryEntry[]=[],includeAdjacent=true):PackResult[]{
  const results=new Map<string,PackResult>();
  tracks.forEach((track,index)=>{
    if(!track.style.trim())return;
    for(const result of findOutreach(kind,track.style,false,includeAdjacent,imported)){
      if(result.match!==3&&result.match!==1 || result.entry.route==='editorial'||result.entry.intakeStatus==='closed')continue;
      const key=normalizeStyle(result.entry.name);
      const row=results.get(key)??{entry:result.entry,tracks:tracks.map(()=>({match:0 as const,tag:'',basis:''})),coverage:0,direct:0,score:0,styles:[],relatedStyles:[],fit:'loose' as const};
      if(result.match>row.tracks[index].match){
        row.tracks[index]={match:result.match as 1|3,tag:result.matchedTag,basis:result.matchBasis};
      }
      results.set(key,row);
    }
  });
  return [...results.values()].map(row=>{
    const found=styleEvidence(row.entry,tracks);
    return {...row,...found,fit:packFit(found.styles.length,found.relatedStyles.length),coverage:row.tracks.filter(t=>t.match>0).length,
    direct:row.tracks.filter(t=>t.match===3).length,score:row.tracks.reduce((n,t)=>n+t.match,0)};
  })
    .sort((a,b)=>fitOrder[a.fit]-fitOrder[b.fit]||b.styles.length-a.styles.length||b.coverage-a.coverage||b.direct-a.direct||b.relatedStyles.length-a.relatedStyles.length||Number(a.entry.route==='research')-Number(b.entry.route==='research')||a.entry.exactStyles.length-b.entry.exactStyles.length||a.entry.name.localeCompare(b.entry.name));
}
export function packMatchText(match:PackMatch,track:PackTrack){
  return !track.style.trim()?'Not analysed':match.match===3?'Direct tag: '+match.tag:match.match===1?'Related tag: '+match.tag:'No tag match';
}
export function makeDemoPackCsv(rows:readonly PackResult[],tracks:readonly PackTrack[]){
  const header=['Name','Type','Fit','Your styles in catalogue','Track coverage','Direct tag matches',...tracks.flatMap((t,i)=>[`Track ${i+1}: ${t.title}`,`Style ${i+1}`,`Style confirmation ${i+1}`,`Match ${i+1}`]),'Listed route','Route URL','Catalogue/source URL','Evidence','Next step','Last recorded review',...labelIntelColumns];
  const values=rows.map(({entry,coverage,direct,fit,styles,tracks:matches})=>[entry.name,entry.kind,fit,styles.join(' / '),coverage+'/'+tracks.length,direct,...tracks.flatMap((t,i)=>[t.title,t.style,t.confirmed?'Artist confirmed':'Unconfirmed',packMatchText(matches[i],t)]),entry.route,entry.url,entry.evidenceUrl,entry.evidence,entry.guidance,entry.checkedAt??'Not recorded',...labelIntelValues(entry)]);
  return '\uFEFF'+[header,...values].map(line=>line.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
export function isSoundCloudPlaylistUrl(value:string){
  try{
    const url=new URL(value.trim());
    return url.protocol==='https:' && !url.username&&!url.password &&
      ((['soundcloud.com','www.soundcloud.com'].includes(url.hostname)&&/^\/[^/]+\/sets\/[^/]+/.test(url.pathname))||
       (url.hostname==='on.soundcloud.com'&&url.pathname.length>1));
  }catch{return false;}
}
