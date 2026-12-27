import {normalizeStyle} from './styleMatching';
export type ResearchQuery={source:string;query:string;url:string};
export function buildResearchQueries(styles:string,artists:string,year:number):ResearchQuery[]{
  const genres=[...new Set(styles.split(/[;,/]/).map(s=>s.trim()).filter(Boolean))].slice(0,8);
  const references=[...new Set(artists.split(/[;,\n]/).map(s=>s.trim()).filter(Boolean))].slice(0,8);
  const date='after:'+(year-2)+'-01-01';
  const items:Array<[string,string]>=[];
  for(const style of genres){
    const quoted='"'+style.replace(/"/g,'')+'"';
    items.push(['Recent releases',quoted+' techno label releases '+date],['Beatport','site:beatport.com/release/ '+quoted+' '+date],['Beatport labels','site:beatport.com/label/ '+quoted],['Bandcamp','site:bandcamp.com '+quoted+' record label '+date],['LabelRadar','site:labelradar.com/labels '+quoted+' portal'],['Discogs','site:discogs.com/label '+quoted],['Official demo pages',quoted+' ("send demos" OR "demo submission" OR "submit demo")']);
  }
  const neighbouring:Record<string,string[]>={acidtechno:['acid rave','303 techno','acid trance'],hardtrance:['neo rave','hard techno trance','tech trance'],cinematictechno:['cinematic hard trance','melodic peak time techno','emotional techno'],peaktimetechno:['driving techno','mainstage techno'],hardtechno:['industrial techno','neo rave'],hypnotictechno:['raw techno','hardgroove'],neorave:['rave techno','hard trance']};
  const variants=[...new Set(genres.flatMap(s=>neighbouring[normalizeStyle(s)]??[]))].slice(0,12);
  for(const style of variants){
    const quoted='"'+style+'"';
    items.push(['Adjacent catalogue',quoted+' underground label EP '+date],['Adjacent demo routes',quoted+' record label ("submit demo" OR "demo submission" OR "send demos")']);
  }
  for(const style of genres.slice(0,4)){
    const quoted='"'+style.replace(/"/g,'')+'"';
    items.push(['Scene / region',quoted+' independent record labels Germany Netherlands Belgium UK Poland Spain France '+date],['DJ-supported releases',quoted+' label "DJ support" release '+date],['Catalogue platform',quoted+' site:traxsource.com OR site:junodownload.com label '+date]);
  }
  for(const artist of references){
    const quoted='"'+artist.replace(/"/g,'')+'"';
    items.push(['Reference artist',quoted+' releases record label '+date],['Artist catalogue','site:beatport.com/release/ '+quoted+' '+date],['Related labels',quoted+' remix EP label Bandcamp '+date]);
  }
  return items.filter((v,i)=>items.findIndex(other=>other[1]===v[1])===i).map(([source,query])=>({source,query,url:'https://www.google.com/search?'+new URLSearchParams({q:query})}));
}
export function researchBrief(styles:string,artists:string,year:number,known:string[]){
 return `Research independent and major electronic music record labels for unreleased music. Styles: ${styles.trim()||'not specified'}; reference artists: ${artists.trim()||'not specified'}. Search across variations, hybrids, adjacent styles and scene/country clusters, without treating all adjacent labels as strong fits.
Use recent Beatport, Bandcamp, Discogs, official catalogue and artists' discographies; then current official demo pages and LabelRadar. Prefer ${year-1}–${year} releases. Keep searching in batches until major sources and style branches are exhausted. Separate strong catalogue examples from related leads. For each label, verify active catalogue, actual release/artist/date and URL; distinguish official open demo instructions, closed intake, and unknown routes. Never invent emails or imply an acceptance likelihood. Note restrictions (private link, upload, BPM, minimum tracks, exclusivity), actual documented promotion/distribution/artist services, and reputation evidence. Avoid guaranteed outcomes. Check duplicates against existing labels: ${known.slice(0,125).join('; ')||'none'}.
Return ONLY a JSON array with objects: {"name":"...", "relatedStyles":["..."], "evidence":"Specific release artist, title, year and why it fits; independently sourced benefits if available", "url":"official label website or genuine demo page URL", "evidenceUrl":"specific release/catalogue URL", "referenceTitle":"...", "referenceArtist":"...", "referenceUrl":"...", "submissionEvidenceUrl":"official instructions URL or empty", "submissionNotes":"current status, channel, restrictions, date checked"}.
Include new leads as well as genuinely new evidence for existing labels. When evidence cannot be verified say so; leave uncertain URL fields empty. The importer will treat all external research as leads requiring human review. Do not send anything.`;
}
