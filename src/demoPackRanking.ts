import {findOutreach,type DirectoryEntry,type OutreachKind} from './outreachDirectory';
import {normalizeStyle} from './styleMatching';
import {csvCell} from './labelExport';
import {labelIntelColumns,labelIntelValues} from './labelIntelligence';

export type PackTrack={title:string;style:string;confirmed:boolean};
export type PackMatch={match:0|1|3;tag:string;basis:string};
export type PackResult={entry:DirectoryEntry;tracks:PackMatch[];coverage:number;direct:number;score:number};
export function rankDemoPack(tracks:readonly PackTrack[],kind:OutreachKind,imported:DirectoryEntry[]=[],includeAdjacent=true):PackResult[]{
  const results=new Map<string,PackResult>();
  tracks.forEach((track,index)=>{
    if(!track.style.trim())return;
    for(const result of findOutreach(kind,track.style,false,includeAdjacent,imported)){
      if(result.match!==3&&result.match!==1 || result.entry.route==='editorial')continue;
      const key=normalizeStyle(result.entry.name);
      const row=results.get(key)??{entry:result.entry,tracks:tracks.map(()=>({match:0 as const,tag:'',basis:''})),coverage:0,direct:0,score:0};
      if(result.match>row.tracks[index].match){
        row.tracks[index]={match:result.match as 1|3,tag:result.matchedTag,basis:result.matchBasis};
      }
      results.set(key,row);
    }
  });
  return [...results.values()].map(row=>({...row,coverage:row.tracks.filter(t=>t.match>0).length,
    direct:row.tracks.filter(t=>t.match===3).length,score:row.tracks.reduce((n,t)=>n+t.match,0)}))
    .sort((a,b)=>b.coverage-a.coverage||b.direct-a.direct||Number(a.entry.route==='research')-Number(b.entry.route==='research')||a.entry.name.localeCompare(b.entry.name));
}
export function packMatchText(match:PackMatch,track:PackTrack){
  return !track.style.trim()?'Not analysed':match.match===3?'Direct tag: '+match.tag:match.match===1?'Related tag: '+match.tag:'No tag match';
}
export function makeDemoPackCsv(rows:readonly PackResult[],tracks:readonly PackTrack[]){
  const header=['Name','Type','Track coverage','Direct tag matches',...tracks.flatMap((t,i)=>[`Track ${i+1}: ${t.title}`,`Style ${i+1}`,`Style confirmation ${i+1}`,`Match ${i+1}`]),'Listed route','Route URL','Catalogue/source URL','Evidence','Next step','Last recorded review',...labelIntelColumns];
  const values=rows.map(({entry,coverage,direct,tracks:matches})=>[entry.name,entry.kind,coverage+'/'+tracks.length,direct,...tracks.flatMap((t,i)=>[t.title,t.style,t.confirmed?'Artist confirmed':'Unconfirmed',packMatchText(matches[i],t)]),entry.route,entry.url,entry.evidenceUrl,entry.evidence,entry.guidance,entry.checkedAt??'Not recorded',...labelIntelValues(entry)]);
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
