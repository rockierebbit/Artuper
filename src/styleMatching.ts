const aliases: Record<string,string> = {
  progressivebreakbeat:'progressivebreaks', melodichousetechno:'melodichouse', melodichouseandtechno:'melodichouse',
  peaktimedrivingtechno:'peaktimetechno', technopeaktimedriving:'peaktimetechno', drivingtechno:'peaktimetechno',
  rawdeephypnotictechno:'hypnotictechno', technorawdeephypnotic:'hypnotictechno', harddancehardcoreneorave:'neorave',
  drumandbass:'drumandbass', drumnbass:'drumandbass', dnb:'drumandbass', acid:'acidtechno',
  cinematichardtrance:'hardtrance'
};
export function normalizeStyle(value: string) {
  const key = value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
  return aliases[key] ?? key;
}
const groups = [
  ['techno','peaktimetechno','acidtechno','cosmictechno','cinematictechno','hardgroove','hypnotictechno','rawtechno','darktechno','melodictechno','psytechno'],
  ['hardtechno','schranz','industrialtechno','hardgroove','neorave','hardtrance','harddance','acidtechno'],
  ['trance','techtrance','hardtrance','acidtrance','cinematictrance','progressivetrance','upliftingtrance','psytrance','neorave'],
  ['melodictechno','cinematictechno','cinematictrance','cosmictechno','melodichouse','progressivehouse','progressivebreaks','progressivetrance','organichouse'],
  ['breakbeat','breaks','progressivebreaks','melodicbreaks','nuskoolbreaks'],
];
export function termsFor(query: string) {
  return [...new Set([query, ...query.replace(/\s*\(tentative\)\s*/gi,'').replace(/peak[ -]?time\s*\/\s*driving techno/gi,'Peak Time Techno').replace(/raw\s*\/\s*deep\s*\/\s*hypnotic techno/gi,'Hypnotic Techno').split(/[,;|/]/)].map(normalizeStyle).filter(Boolean))];
}
export function adjacent(a: string, b: string) {
  return a !== b && (groups.some(group => group.includes(a) && group.includes(b)) ||
    (a.length >= 5 && b.length >= 5 && (a.includes(b) || b.includes(a))));
}
