import type {DirectoryEntry} from './outreachDirectory';
import {labelProfile,prestigeMethod} from './labelIntelligence';
import './demo-pack.css';

export function LabelSort({sort,onSort,total,assessed}:{sort:'prestige'|'fit';onSort:(v:'prestige'|'fit')=>void;total:number;assessed:number}){
 return <div className="label-intelligence-controls">
   <label>Rank labels by<select value={sort} onChange={e=>onSort(e.target.value as 'prestige'|'fit')}><option value="prestige">Prestige / documented reach</option><option value="fit">Musical fit first</option></select></label>
   <small>{assessed} of {total} results have a prestige tier. {prestigeMethod} The catalogue is curated, not a complete worldwide registry.</small>
 </div>;
}
export default function LabelIntelligence({entry}:{entry:DirectoryEntry}){
 if(entry.kind!=='Label')return null;
 const p=labelProfile(entry);
 return <div className="label-intelligence">
   <p><strong>Prestige:</strong> {p?.tier??'Not assessed'}{p?.rationale?' · '+p.rationale:''} {p?.prestigeSource&&<a href={p.prestigeSource} target="_blank" rel="noreferrer">Evidence</a>}</p>
   <p><strong>What the label offers / documented activity:</strong> {p?.benefits??'No verified public offer. Ask about distribution, promotion, royalty split and rights.'} {p?.benefitsSource&&<a href={p.benefitsSource} target="_blank" rel="noreferrer">Source</a>}</p>
   {p?.caution&&<p><strong>Before submitting:</strong> {p.caution}</p>}
   <small>Actual benefits depend on signing and the agreed contract. No guaranteed features, DJ support or bookings.</small>
 </div>;
}
