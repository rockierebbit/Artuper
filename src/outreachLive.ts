type LiveResult = {name: string; url: string; curator?: string; tracks: number; related?: string; date: number};

const audius = 'https://audius.co';
const relatedPlaylistStyle: Record<string, string> = {
  'tech trance': 'Trance',
  'progressive breaks': 'Breakbeat',
  'melodic breaks': 'Breakbeat',
  'melodic house and techno': 'Melodic House',
};

function words(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim()
    .replace(/\bprogressive breakbeat\b/g, 'progressive breaks');
}

function mentions(text: string, style: string) {
  return (' ' + words(text) + ' ').includes(' ' + words(style) + ' ');
}

function readDate(value: string | undefined) {
  return Date.parse(value ?? '') || 0;
}

function playlistLink(value: string | undefined) {
  if (!value) return '';
  try {
    const url = new URL(value, audius);
    if (url.origin === audius && !url.username && !url.password && /^\/[^/]+\/playlist\/[^/]+\/?$/.test(url.pathname)) {
      return audius + url.pathname;
    }
  } catch {
    return '';
  }
  return '';
}

type AudiusPlaylist = {
  playlist_name?: string;
  description?: string;
  permalink?: string;
  track_count?: number;
  updated_at?: string;
  is_album?: boolean;
  is_private?: boolean;
  is_delete?: boolean;
  user?: {name?: string};
};

async function searchPlaylists(query: string, signal: AbortSignal, related?: string): Promise<LiveResult[]> {
  const url = new URL('https://api.audius.co/v1/playlists/search');
  url.search = new URLSearchParams({query: related ?? query, limit: '40', app_name: 'Artuper'}).toString();
  const response = await fetch(url, {signal: AbortSignal.any([signal, AbortSignal.timeout(9000)])});
  if (!response.ok) throw new Error('Audius search failed');
  const payload = await response.json();
  if (!Array.isArray(payload.data)) throw new Error('Unexpected Audius response');
  const rows: AudiusPlaylist[] = payload.data;
  return rows.flatMap(row => {
    const name = row.playlist_name?.trim();
    const link = playlistLink(row.permalink);
    const tracks = row.track_count ?? 0;
    if (!name || !link || row.is_album || row.is_private || row.is_delete || tracks < 3) return [];
    const text = name + ' ' + (row.description ?? '');
    const exact = mentions(text, query);
    if (!exact && (!related || !mentions(text, related))) return [];
    return [{name, url: link, tracks, curator: row.user?.name, related: exact ? undefined : related, date: readDate(row.updated_at)}];
  });
}

export async function searchAudiusPlaylists(query: string, signal: AbortSignal) {
  const results = await searchPlaylists(query, signal);
  const related = relatedPlaylistStyle[words(query)];
  if (results.length < 6 && related) {
    try {
      results.push(...await searchPlaylists(query, signal, related));
    } catch (error) {
      if (!results.length || signal.aborted) throw error;
    }
  }
  const byLink = new Map<string, LiveResult>();
  const sorted = results.sort((first, second) =>
    Number(Boolean(first.related)) - Number(Boolean(second.related)) || second.date - first.date);
  for (const result of sorted) {
    const key = result.url.toLowerCase();
    if (!byLink.has(key)) byLink.set(key, result);
  }
  return [...byLink.values()];
}
