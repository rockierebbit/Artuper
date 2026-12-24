import type {DirectoryEntry} from './outreachDirectory';

export const researchStorageKey = 'artuper.private-label-research.v1';
export const safeWebUrl = (value: string): string => {
  try {
    const url = new URL(value.trim());
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
};

export function researchSearch(name: string, suffix = 'record label releases demo submissions') {
  return 'https://www.google.com/search?' + new URLSearchParams({q: name + ' ' + suffix});
}

type ResearchRow = {name: string; styles?: string; evidence?: string; url?: string};
const plain = (s: string) => s.replace(/^\*+|\*+$/g, '').trim();

export function parseResearch(text: string, defaultStyle: string): DirectoryEntry[] {
  const cleaned = text.replace(/^\uFEFF/, '').trim();
  if (cleaned.length > 300000) throw new Error('Use a list smaller than 300 KB.');
  let rows: ResearchRow[] = [];
  if (cleaned.startsWith('[')) {
    const payload: unknown = JSON.parse(cleaned);
    if (!Array.isArray(payload)) throw new Error('Expected a JSON array.');
    rows = payload.filter(row => row && typeof row.name === 'string').map(row => ({
      name: row.name, styles: Array.isArray(row.relatedStyles) && row.relatedStyles.length ? row.relatedStyles.filter((v: unknown) => typeof v === 'string').join(';') : Array.isArray(row.exactStyles) ? row.exactStyles.filter((v: unknown) => typeof v === 'string').join(';') : typeof row.styles === 'string' ? row.styles : '',
      evidence: typeof row.evidence === 'string' ? row.evidence : '', url: typeof row.url === 'string' ? row.url : '',
    }));
  } else {
    // Accept the existing research document's "Labele do wysyłek" table without importing its DJ or purchased-track tables.
    const markdown = cleaned.split(/\r?\n/);
    const heading = markdown.findIndex(line => /^#{1,6}\s+.*(?:labele do wysyłek|labels? (?:to contact|research|shortlist))/i.test(line));
    const selected = heading < 0 ? markdown : markdown.slice(heading + 1).slice(0, (() => {
      const n = markdown.slice(heading + 1).findIndex(line => /^#{1,6}\s/.test(line));
      return n < 0 ? undefined : n;
    })());
    for (const raw of selected) {
      const line = raw.trim();
      if (!line || /^#|^[-*]\s|^\*\*/.test(line)) continue;
      if (line.startsWith('|')) {
        const cells = line.replace(/^\||\|$/g, '').split('|').map(plain);
        if (!cells[0] || /^[-:\s]+$/.test(cells[0]) || /^(label|name|nazwa|artysta|#)$/i.test(cells[0])) continue;
        rows.push({name: cells[0], evidence: cells[1]});
      } else {
        const [name, styles, evidence, url] = line.split('\t').map(plain);
        if (!/^(label|name|nazwa)$/i.test(name) && !/^https?:/.test(name)) rows.push({name, styles, evidence, url});
      }
    }
  }
  const seen = new Set<string>();
  return rows.flatMap(row => {
    const name = row.name.trim().slice(0, 120);
    const key = name.toLowerCase();
    if (!name || seen.has(key) || seen.size >= 500) return [];
    seen.add(key);
    const styles = (row.styles || defaultStyle).split(/[;,/]/).map(s => s.trim().slice(0, 100)).filter(Boolean);
    const url = safeWebUrl(row.url || '');
    return [{name, kind: 'Label' as const, route: 'research' as const, exactStyles: [], relatedStyles: styles,
      evidence: row.evidence?.trim().slice(0, 1000) || 'Imported research lead; no independent verification.',
      url: url || researchSearch(name), evidenceUrl: url || researchSearch(name, 'discography releases'),
      guidance: 'Imported by you. Check recent releases, fit and the current submission route before pitching.',
      privateResearch: true}];
  });
}

export function mergeResearch(current: DirectoryEntry[], incoming: DirectoryEntry[]) {
  const rows = new Map(current.map(row => [row.name.toLowerCase(), row]));
  for (const row of incoming) rows.set(row.name.toLowerCase(), row);
  return [...rows.values()].slice(0, 500);
}

export function loadResearch(): DirectoryEntry[] {
  try { return parseResearch(localStorage.getItem(researchStorageKey) ?? '[]', ''); }
  catch { return []; }
}

export function exportResearch(rows: DirectoryEntry[]) {
  const blob = new Blob([JSON.stringify(rows, null, 2)], {type:'application/json'});
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href; a.download = 'artuper-label-research.json'; a.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
