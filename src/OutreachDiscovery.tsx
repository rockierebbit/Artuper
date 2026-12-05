import {useState} from 'react';
import {findOutreach, instagramHandle, type DirectoryEntry, type OutreachKind, type OutreachRoute} from './outreachDirectory';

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
  if (entry.route === 'submission') return entry.kind === 'Label' ? 'Open demo instructions' : 'Open curator submission';
  return entry.kind === 'Playlist' ? 'Listen on Spotify' : 'Open label page';
}

function DiscoveryLinks({kind, term}: {kind: OutreachKind; term: string}) {
  const search = term || 'electronic music';
  const style = encodeURIComponent(search);
  const exactTag = new URLSearchParams({query: 'tag:"' + search.replace(/["\\]/g, '') + '"', type: 'release', method: 'indexed', advanced: '1'});
  const techTrance = /^tech[ -]?trance$/i.test(search);
  const instagramSearch = new URLSearchParams({q: 'site:instagram.com ' + search + ' DJ producer'});
  return <details>
    <summary>Search beyond this directory</summary>
    {kind === 'Label' && <ul>
      <li><a href={'https://www.discogs.com/search/?type=release&style=' + style} target="_blank" rel="noreferrer">Find labels through Discogs releases</a></li>
      <li><a href={'https://musicbrainz.org/search?' + exactTag} target="_blank" rel="noreferrer">Find tagged releases on MusicBrainz</a></li>
      {techTrance && <li><a href="https://www.beatport.com/genre/trance/7/tracks?facets%5B0%5D=subGenreName%3ATech" target="_blank" rel="noreferrer">Browse Tech Trance releases on Beatport</a></li>}
    </ul>}
    {kind === 'Playlist' && <ul>
      <li><a href={'https://open.spotify.com/search/' + style + '/playlists'} target="_blank" rel="noreferrer">Search Spotify playlists for this style</a></li>
      <li><a href="https://play.soundplate.com/" target="_blank" rel="noreferrer">Browse Soundplate curator submissions</a></li>
      <li><a href="https://dailyplaylists.com/" target="_blank" rel="noreferrer">Browse DailyPlaylists</a></li>
    </ul>}
    {kind === 'DJ' && <p><a href={'https://www.google.com/search?' + instagramSearch} target="_blank" rel="noreferrer">Search for public DJ profiles on Instagram</a>. Look for someone who regularly plays your kind of music, then add their profile below.</p>}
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
  const term = query ?? style;
  const matches = findOutreach(kind, term, routeOnly && kind !== 'DJ');
  const hasStyleMatch = matches.some(result => result.entry.route !== 'editorial');

  return <div className="outreach-discovery">
    <div role="group" aria-label="Contact category" className="workspace-inline-actions outreach-categories">
      {kinds.map(item => <button key={item.id} type="button" className="workspace-button-secondary"
        aria-pressed={kind === item.id} onClick={() => onKind(item.id)}>{item.title}</button>)}
    </div>
    <label>Search by style or name<input type="search" value={term} maxLength={100}
      placeholder={kind === 'DJ' ? 'e.g. Tech Trance or Brenak' : 'e.g. Tech Trance or Progressive Breaks'}
      onChange={event => setQuery(event.target.value)} /></label>
    <div className="workspace-inline-actions">
      {['Tech Trance', 'Progressive Breaks'].map(tag => <button type="button" key={tag}
        className="workspace-button-secondary" aria-pressed={tag.toLowerCase() === term.trim().toLowerCase()} onClick={() => setQuery(tag)}>{tag}</button>)}
      {query !== null && style && <button type="button" className="workspace-button-secondary" onClick={() => setQuery(null)}>Use project style</button>}
    </div>
    {kind !== 'DJ' && <label className="outreach-toggle">
      <input type="checkbox" checked={routeOnly} onChange={event => setRouteOnly(event.target.checked)}/> With a submission route
    </label>}
    <p role="status">{matches.length} {matches.length === 1 ? 'result' : 'results'} in the checked directory{term.trim() ? ' for “' + term.trim() + '”' : ''}.</p>
    {term.trim() && !hasStyleMatch && <p>No style or name match in this directory. Search below to find more contacts.</p>}
    <div className="studio-item-grid studio-item-grid--sources">
      {matches.map(({entry, match}) => {
        const saved = hasContact(entry);
        const handle = entry.route === 'instagram' ? instagramHandle(entry.url) : '';
        return <article key={entry.name} className={'studio-item-card studio-item-card--source' + (saved ? ' studio-item-card--active' : '')}>
          <div className="outreach-badges">
            <span className="studio-card-status">{routeLabel(entry.route, entry.kind)}</span>
            {match === 3 && <small>Exact style</small>}
            {match === 1 && <small>Related style</small>}
            {entry.djTier && <small>{entry.djTier}</small>}
          </div>
          <h4>{entry.name}</h4>
          <p>{entry.evidence} <a href={entry.evidenceUrl} target="_blank" rel="noreferrer">Source</a></p>
          <p><small>{entry.guidance}</small></p>
          <div className="studio-card-actions">
            <a href={entry.url} target="_blank" rel="noreferrer">{openLabel(entry)}</a>
            {handle && <a href={'https://ig.me/m/' + handle} target="_blank" rel="noreferrer">Open Instagram DM</a>}
            <button type="button" className="workspace-button-secondary" disabled={!ready || saved}
              aria-label={(saved ? 'On your list: ' : 'Add to list: ') + entry.name}
              onClick={() => onAdd(entry)}>{saved ? 'On your list' : 'Add to list'}</button>
          </div>
        </article>;
      })}
    </div>
    <DiscoveryLinks kind={kind} term={term.trim()}/>
    <small>Directory sources checked on 5 December 2026. Message availability depends on the recipient’s settings.</small>
  </div>;
}
