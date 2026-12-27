import {useEffect, useRef, useState} from 'react';
import {findOutreach, instagramHandle, type DirectoryEntry, type OutreachKind, type OutreachRoute} from './outreachDirectory';
import {searchAudiusPlaylists} from './outreachLive';
import PrivateLabelResearch from './PrivateLabelResearch';
import {loadResearch, researchSearch} from './labelResearch';
import {downloadLabelCsv} from './labelExport';
import LabelIntelligence,{LabelSort} from './LabelProfileCard';
import {labelProfile,sortContactRows} from './labelIntelligence';

const kinds: Array<{id: OutreachKind; title: string}> = [
  {id: 'Label', title: 'Labels'},
  {id: 'Playlist', title: 'Playlists'},
  {id: 'DJ', title: 'DJs'},
];

export function routeLabel(route: OutreachRoute, kind: OutreachKind) {
  if (route === 'editorial') return 'Editorial pitch';
  if (route === 'instagram') return 'Instagram profile';
  if (route === 'submission') return kind === 'Label' ? 'Demo instructions' : 'Curator submission';
  return 'Research only';
}

function openLabel(entry: DirectoryEntry) {
  if (entry.route === 'editorial') return 'Open Spotify for Artists';
  if (entry.route === 'instagram') return 'View Instagram profile';
  if (entry.route === 'submission') {
    if (entry.kind === 'Playlist') return 'Open curator submission';
    if (entry.url.startsWith('https://www.labelradar.com/')) return 'Open LabelRadar submission';
    return 'Open demo instructions';
  }
  return entry.kind === 'Playlist' ? 'Open playlist' : 'Open label page';
}

function matchLabel(match: number, entry: DirectoryEntry) {
  if (match === 3) return 'Direct style match';
  if (match === 2) return 'Name match';
  if (match === 1) return 'Related style · review';
  return entry.privateResearch ? 'Imported lead' : 'Not style-ranked';
}

function AudiusDiscovery({term}: {term: string}) {
  const [results, setResults] = useState<Awaited<ReturnType<typeof searchAudiusPlaylists>> | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function search() {
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setFailed(false);
    try {
      setResults(await searchAudiusPlaylists(term, controller.signal));
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  return <details>
    <summary>Find extra playlists on Audius</summary>
    <p>Audius matches are for listening and curator research. The search shares the entered term with Audius. <a href="https://audius.co/legal/api-terms" target="_blank" rel="noreferrer">Audius API terms</a> · <a href="https://audius.co/legal/privacy-policy" target="_blank" rel="noreferrer">Audius privacy policy</a></p>
    <button type="button" className="workspace-button-secondary" disabled={loading} onClick={() => void search()}>{loading ? 'Searching Audius…' : 'Search Audius'}</button>
    {failed && <p role="status">Audius is unavailable right now. You can try again.</p>}
    {results && !failed && <>
      <p role="status">{results.length ? `${results.length} Audius playlists for “${term}”.` : `No matching Audius playlists for “${term}”.`}</p>
      {results.length > 0 && <ul>
        {results.map(result => <li key={result.url}><a href={result.url} target="_blank" rel="noreferrer">{result.name}</a>
          {' · '}{result.related ? 'Related: ' + result.related : 'Style in listing'}
          {result.curator && ' · ' + result.curator} · {result.tracks} tracks</li>)}
      </ul>}
    </>}
  </details>;
}

function DiscoveryLinks({kind, term}: {kind: OutreachKind; term: string}) {
  const search = term || 'electronic music';
  const style = encodeURIComponent(search);
  const exactTag = new URLSearchParams({query: 'tag:"' + search.replace(/["\\]/g, '') + '"', type: 'release', method: 'indexed', advanced: '1'});
  const techTrance = /^tech[ -]?trance$/i.test(search);
  const instagramSearch = new URLSearchParams({q: 'site:instagram.com ' + search + ' DJ producer'});
  return <details>
    <summary>Search more sources</summary>
    {kind === 'Label' && <ul>
      <li><a href={'https://www.discogs.com/search/?type=release&style=' + style} target="_blank" rel="noreferrer">Find labels through Discogs releases</a></li>
      <li><a href={'https://musicbrainz.org/search?' + exactTag} target="_blank" rel="noreferrer">Find tagged releases on MusicBrainz</a></li>
      <li><a href={'https://www.google.com/search?' + new URLSearchParams({q: 'site:labelradar.com/labels "' + search.replace(/"/g, '') + '" demos'})} target="_blank" rel="noreferrer">Find open demo pages on LabelRadar</a></li>
      {techTrance && <li><a href="https://www.beatport.com/genre/trance/7/tracks?facets%5B0%5D=subGenreName%3ATech" target="_blank" rel="noreferrer">Browse Tech Trance releases on Beatport</a></li>}
    </ul>}
    {kind === 'Playlist' && <ul>
      <li><a href={'https://open.spotify.com/search/' + style + '/playlists'} target="_blank" rel="noreferrer">Search Spotify playlists for this style</a></li>
      <li><a href="https://play.soundplate.com/" target="_blank" rel="noreferrer">Browse Soundplate curator submissions</a></li>
      <li><a href="https://dailyplaylists.com/" target="_blank" rel="noreferrer">Browse DailyPlaylists</a></li>
    </ul>}
    {kind === 'DJ' && <ul>
      <li><a href={'https://www.google.com/search?' + instagramSearch} target="_blank" rel="noreferrer">Search for public DJ profiles on Instagram</a></li>
      <li><a href={'https://www.mixcloud.com/search/?' + new URLSearchParams({q: search})} target="_blank" rel="noreferrer">Find sets in this style on Mixcloud</a></li>
    </ul>}
  </details>;
}

export default function OutreachDiscovery({kind, onKind, style, ready, hasContact, onAdd}: {
  kind: OutreachKind;
  onKind: (value: OutreachKind) => void;
  style: string;
  ready: boolean;
  hasContact: (entry: DirectoryEntry) => boolean;
  onAdd: (entry: DirectoryEntry) => void;
}) {
  const [query, setQuery] = useState<string | null>(null);
  const [routeOnly, setRouteOnly] = useState(false);
  const [topOnly, setTopOnly] = useState(false);
  const [sort,setSort]=useState<'prestige'|'fit'>('prestige');
  const [includeAdjacent, setIncludeAdjacent] = useState(true);
  const [imported, setImported] = useState(loadResearch);
  const [expandedKey, setExpandedKey] = useState('');
  const term = query ?? style;
  const displayKey = JSON.stringify([kind, term, routeOnly, topOnly, includeAdjacent, imported.length,sort]);
  const matches = findOutreach(kind, term, routeOnly && kind !== 'DJ', includeAdjacent, imported);
  const rankedMatches = sortContactRows(topOnly ? matches.filter(result => result.match === 3) : matches,kind==='Label'?sort:'fit');
  const hasStyleMatch = matches.some(result => result.entry.route !== 'editorial');
  const submissionCount = rankedMatches.filter(result => result.entry.route === 'submission').length;
  const directCount = rankedMatches.filter(result => result.match === 3).length;
  const relatedCount = rankedMatches.filter(result => result.match === 1).length;
  const shown = displayKey === expandedKey ? rankedMatches : rankedMatches.slice(0, 12);

  return <div className="outreach-discovery">
    <div role="group" aria-label="Contact category" className="workspace-inline-actions outreach-categories">
      {kinds.map(item => <button key={item.id} type="button" className="workspace-button-secondary"
        aria-pressed={kind === item.id} onClick={() => onKind(item.id)}>{item.title}</button>)}
    </div>
    <label>Search by style or name<input type="search" value={term} maxLength={100}
      placeholder="e.g. Hard Trance / Neo Rave or a label name"
      onChange={event => setQuery(event.target.value)} /></label>
    <div className="workspace-inline-actions">
      {['Acid Techno / Hard Trance / Cinematic Techno', 'Acid Techno', 'Cinematic Techno', 'Peak Time Techno', 'Hard Techno', 'Hard Trance', 'Neo Rave', 'Schranz', 'Tech Trance', 'Progressive Breaks', 'Melodic House'].map(tag => <button type="button" key={tag}
        className="workspace-button-secondary" aria-pressed={tag.toLowerCase() === term.trim().toLowerCase()} onClick={() => setQuery(tag)}>{tag}</button>)}
      {query !== null && style && <button type="button" className="workspace-button-secondary" onClick={() => setQuery(null)}>Use project style</button>}
    </div>
    {kind === 'Label' && <PrivateLabelResearch rows={imported} onChange={setImported} style={style}/>}
    <label className="outreach-toggle">
      <input type="checkbox" checked={includeAdjacent} onChange={event => setIncludeAdjacent(event.target.checked)}/> Expand to adjacent styles
    </label>
    {kind !== 'DJ' && <label className="outreach-toggle">
      <input type="checkbox" checked={routeOnly} onChange={event => setRouteOnly(event.target.checked)}/> With a submission route
    </label>}
    <label className="outreach-toggle">
      <input type="checkbox" checked={topOnly} onChange={event => setTopOnly(event.target.checked)}/> Direct style matches only
    </label>
    <p className="outreach-method">Musical fit uses catalogue style tags, not audio similarity or likelihood of acceptance. Submission links are separate; check them before sending.</p>
    {kind==='Label'&&<LabelSort sort={sort} onSort={setSort} total={rankedMatches.length} assessed={rankedMatches.filter(r=>{const p=labelProfile(r.entry);return p&&p.tier!=='Not assessed'}).length}/>}
    <p role="status">{rankedMatches.length} {rankedMatches.length === 1 ? 'result' : 'results'}{term.trim() ? ' for “' + term.trim() + '”' : ''}.
      {kind !== 'DJ' && ` ${submissionCount} with ${kind === 'Label' ? 'a demo route' : 'a curator submission route'}.`}</p>
    {kind==='Label' && rankedMatches.length>0 && <div className="workspace-inline-actions">
      {term.trim() && <small>{directCount} direct · {relatedCount} related</small>}
      <button type="button" className="workspace-button-secondary" onClick={()=>downloadLabelCsv(rankedMatches,term)}>Export all {rankedMatches.length} labels (CSV)</button>
    </div>}
    {term.trim() && !hasStyleMatch && <p>No style or name match in this directory. Search below to find more contacts.</p>}
    <div className="studio-item-grid studio-item-grid--sources">
      {shown.map(({entry, match, matchedTag, matchBasis}) => {
        const saved = hasContact(entry);
        const handle = entry.route === 'instagram' ? instagramHandle(entry.url) : '';
        return <article key={entry.name} className={'studio-item-card studio-item-card--source' + (saved ? ' studio-item-card--active' : '')}>
          <div className="outreach-badges">
            <span className="studio-card-status">{routeLabel(entry.route, entry.kind)}</span>
            <small className="outreach-fit-score">{matchLabel(match, entry)}</small>
            {entry.djTier && <small>{entry.djTier}</small>}
          </div>
          <h4>{entry.name}</h4>
          {matchedTag && <small>{matchBasis==='adjacent'?'Adjacent catalogue tag':matchBasis==='related'?'Related catalogue tag':'Matching catalogue tag'}: {matchedTag}</small>}
          <p>{entry.evidence} <a href={entry.evidenceUrl} target="_blank" rel="noreferrer">{entry.privateResearch ? 'Research link' : 'Source'}</a></p>
          {entry.checkedAt && <small>Source reviewed {entry.checkedAt}; recheck before sending.</small>}
          {entry.exactStyles.length > 0 && <p className="outreach-style-list">{entry.exactStyles.join(' · ')}</p>}
          <LabelIntelligence entry={entry}/>
          <p><strong>{entry.route === 'submission' ? (kind === 'Label' ? 'How to send a demo' : 'How to submit') : 'Next step'}</strong> · {entry.guidance}</p>
          <div className="studio-card-actions">
            <a href={entry.url} target="_blank" rel="noreferrer">{entry.privateResearch && entry.route === 'research' ? 'Research label' : openLabel(entry)}</a>
            {entry.kind === 'Label' && <a href={'#label-desk?label='+encodeURIComponent(entry.name)}>Prepare personal pitch</a>}
            {entry.kind === 'Label' && <a href={researchSearch(entry.name, 'latest releases Beatport Bandcamp')} target="_blank" rel="noreferrer">Recent releases</a>}
            {handle && <a href={'https://ig.me/m/' + handle} target="_blank" rel="noreferrer">Open Instagram DM</a>}
            {ready && <button type="button" className="workspace-button-secondary" disabled={saved}
              aria-label={(saved ? 'On your list: ' : 'Add to list: ') + entry.name}
              onClick={() => onAdd(entry)}>{saved ? 'On your list' : 'Add to list'}</button>}
          </div>
        </article>;
      })}
    </div>
    {shown.length < rankedMatches.length && <button type="button" className="workspace-button-secondary"
      onClick={() => setExpandedKey(displayKey)}>Show {rankedMatches.length - shown.length} more</button>}
    {kind === 'Playlist' && !routeOnly && term.trim().length >= 3 && <AudiusDiscovery key={term.trim()} term={term.trim()}/>}
    <DiscoveryLinks kind={kind} term={term.trim()}/>
  </div>;
}
