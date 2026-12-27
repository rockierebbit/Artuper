import type {DirectoryEntry} from './outreachDirectory';
import {labelIntelColumns,labelIntelValues} from './labelIntelligence';
type Result={entry:DirectoryEntry;match:number;matchedTag:string;matchBasis:string};
export function csvCell(value:unknown){
  let text=String(value??'');
  // Imported labels/notes may contain spreadsheet formulas. Export as text.
  if(/^[\s\u0000-\u001f]*[=+@-]/.test(text))text="'"+text;
  return '"'+text.replaceAll('"','""')+'"';
}
export function makeLabelCsv(rows:readonly Result[],query:string) {
  const columns=['Label','Search profile','Match basis','Matched catalogue tag','Catalogue styles','Related styles','Route','Demo or research URL','Source URL','Evidence','Next step','Last source review',...labelIntelColumns];
  const values=rows.filter(r=>r.entry.kind==='Label').map(({entry,matchedTag,matchBasis})=>[
    entry.name,query,matchBasis,matchedTag,entry.exactStyles.join('; '),(entry.relatedStyles??[]).join('; '),
    entry.route,entry.url,entry.evidenceUrl,entry.evidence,entry.guidance,entry.checkedAt??'',...labelIntelValues(entry)
  ]);
  return '\uFEFF'+[columns,...values].map(line=>line.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
export function downloadLabelCsv(rows:readonly Result[],query:string){
  const href=URL.createObjectURL(new Blob([makeLabelCsv(rows,query)],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');link.href=href;link.download='artuper-label-shortlist.csv';link.click();
  setTimeout(()=>URL.revokeObjectURL(href),1000);
}
