export type OutreachKind = 'Label' | 'Playlist' | 'DJ';
export type OutreachRoute = 'submission' | 'editorial' | 'instagram' | 'research';

export type DirectoryEntry = {
  name: string;
  kind: OutreachKind;
  route: OutreachRoute;
  url: string;
  exactStyles: string[];
  relatedStyles?: string[];
  evidence: string;
  evidenceUrl: string;
  guidance: string;
  checkedAt?: string;
  privateResearch?: boolean;
  importedEvidence?: {referenceTitle?: string; referenceArtist?: string; referenceUrl?: string; submissionEvidenceUrl?: string; submissionNotes?: string; catalogueUrl?: string};
  djTier?: 'Specialist' | 'Established';
  intakeStatus?: 'closed' | 'open';
  contactHint?: {channel:'email'|'form'|'instagram';value:string;source:string};
};

const trance = ['Tech Trance', 'Hard Trance'];
const breaks = ['Progressive Breaks'];

export const editorialPitch = {
  name: 'Spotify editorial pitch',
  kind: 'Playlist',
  route: 'editorial',
  url: 'https://artists.spotify.com/',
  exactStyles: [],
  evidence: 'Official Spotify pitching guide',
  evidenceUrl: 'https://support.spotify.com/us/artists/article/pitching-music-and-videos-to-playlist-editors/',
  guidance: 'Pitch one unreleased track in Music → Upcoming after delivery by your distributor. Submit at least seven days before release for your followers’ Release Radar.',
} satisfies DirectoryEntry;

const labels: DirectoryEntry[] = [
  {name:'Interplay Records',kind:'Label',route:'submission',url:'https://interplayrecords.com/',exactStyles:['Trance','Melodic Techno'],relatedStyles:['Tech Trance','Progressive Trance'],evidence:'Mixed electronic catalogue. Check the target imprint.',evidenceUrl:'https://www.beatport.com/label/interplay-records/62522/tracks',checkedAt:'2026-12-29',guidance:'Use the official demo form. Supply a mastered WAV via a streamable, downloadable private SoundCloud, Dropbox, Google Drive or Yandex Disk link.'},
  {
    name: 'HTE Recordings', kind: 'Label', route: 'submission',
    checkedAt:'2026-12-29', contactHint:{channel:'email',value:'hardtranceeurope@gmail.com',source:'https://www.hterecordings.com/about-us'},
    url: 'https://www.hterecordings.com/about-us', exactStyles: trance, relatedStyles: ['Trance', 'Acid Trance'],
    evidence: 'Black Hole’s HTE profile lists tech trance and hard trance.',
    evidenceUrl: 'https://www.blackholerecordings.com/labels/hte-recordings',
    guidance: 'The label lists an email for demos and asks for a private SoundCloud link with downloads enabled.',
  },
  {
    name: 'Hard Trance Revolution Records', kind: 'Label', route: 'submission',
    url: 'https://www.labelradar.com/labels/hardtrancerevolutionrecords/portal', exactStyles: trance, relatedStyles: ['Trance', 'Hard Techno'],
    evidence: 'The label’s own submission portal lists tech trance, hard trance and hard techno.',
    evidenceUrl: 'https://www.labelradar.com/labels/hardtrancerevolutionrecords/portal',
    guidance: 'Use its LabelRadar form and check current upload requirements there.',
  },
  {
    name: 'Coldharbour Recordings', kind: 'Label', route: 'submission',
    checkedAt:'2026-12-29', contactHint:{channel:'email',value:'promos@coldharbourrecordings.com',source:'https://www.coldharbourrecordings.com/send-demo/'},
    url: 'https://www.coldharbourrecordings.com/send-demo/', exactStyles: ['Tech Trance'], relatedStyles: ['Trance', 'Progressive Trance', 'Hard Trance'],
    evidence: 'The label describes Daxson & JKult’s “Beyond Belief” as tech trance.',
    evidenceUrl: 'https://www.coldharbourrecordings.com/music/daxson-jkult-beyond-belief/',
    guidance: 'Submit a private or unlisted listening link through its demo form. The label asks for links rather than attachments.',
  },
  {
    name: 'Play It Forward Music', kind: 'Label', route: 'submission',
    url: 'https://pifofficial.com/', exactStyles: ['Tech Trance', 'Trance', 'Uplifting Trance', 'Progressive Trance'],
    evidence: 'The label’s demo section explicitly includes tech trance.',
    evidenceUrl: 'https://pifofficial.com/',
    guidance: 'Visit the demo section for its submission email and guidelines. The label says its catalog is still being built.',
  },
  {
    name: 'Outburst Records', kind: 'Label', route: 'research',
    url: 'https://outburstrecords.com/pages/contact', exactStyles: ['Tech Trance','Hard Trance','Peak Time Techno'], relatedStyles: ['Trance','Cinematic Techno'],
    evidence: 'Mark Sherry and Systembreaker’s Heaven Is My XTC combines hard trance, tech trance and peak-time techno.',
    evidenceUrl: 'https://www.beatport.com/release/heaven-is-my-xtc/5250045',
    guidance: 'Use the general contact page to confirm whether the label currently accepts demos.',
  },
  {
    name: 'Afterdark', kind: 'Label', route: 'research',
    url: 'https://www.blackholerecordings.com/labels/afterdark', exactStyles: ['Tech Trance'], relatedStyles: ['Trance', 'Hard Trance'],
    evidence: 'Black Hole’s Afterdark profile lists tech trance.',
    evidenceUrl: 'https://www.blackholerecordings.com/labels/afterdark',
    guidance: 'Review the label profile and check for a current submission route before pitching.',
  },
  {
    name: 'Morphosis Records', kind: 'Label', route: 'submission',
    url: 'https://www.morphosisrecords.com/', exactStyles: breaks, relatedStyles: ['Breakbeat', 'Progressive House', 'Melodic Breaks'],
    evidence: 'The catalog includes Retroid’s progressive-breaks release “Dreams”.',
    evidenceUrl: 'https://morphosis.bandcamp.com/album/dreams',
    guidance: 'The demo section asks for unreleased music, a short bio and contact details. Use a private SoundCloud link or its 320 kbps MP3 uploader.',
  },
  {
    name: 'Pro B Tech Music', kind: 'Label', route: 'submission',
    url: 'https://probtechmusic.com/ar-and-demos/', exactStyles: breaks, relatedStyles: ['Breakbeat', 'Progressive House'],
    evidence: 'The label’s Inflyte profile lists progressive breaks.',
    evidenceUrl: 'https://inflyteapp.com/r/ihl196',
    guidance: 'Use the A&R form with a streaming link. Add a short note explaining why the track fits.',
  },
];

const playlists: DirectoryEntry[] = [
  editorialPitch,
  {
    name: 'FSOE Tech Trance & Techno', kind: 'Playlist', route: 'research',
    url: 'https://open.spotify.com/playlist/4Rw9ZpeLbpEmqvsmeAfx32',
    exactStyles: ['Tech Trance'], relatedStyles: ['Trance', 'Techno', 'Hard Trance'],
    evidence: 'A Spotify playlist focused on tech trance and techno.',
    evidenceUrl: 'https://open.spotify.com/playlist/4Rw9ZpeLbpEmqvsmeAfx32',
    guidance: 'Listen for fit and check the description for current contact details. A dedicated playlist submission link has not been verified.',
  },
  {
    name: 'Morphosis: Progressive Breaks', kind: 'Playlist', route: 'research',
    url: 'https://open.spotify.com/playlist/6KnmOFdoBXNC0pPiLYyu39',
    exactStyles: breaks, relatedStyles: ['Breakbeat', 'Melodic Breaks'],
    evidence: 'The label features this progressive-breaks playlist on its official site.',
    evidenceUrl: 'https://www.morphosisrecords.com/',
    guidance: 'Listen for fit. The label’s demo form is for record submissions; a separate playlist submission route has not been verified.',
  },
  {
    name: 'Analog Experience', kind: 'Playlist', route: 'submission',
    url: 'https://dailyplaylists.com/curators/analog-experience',
    exactStyles: ['Breakbeat', 'Trance', 'Acid Techno'], relatedStyles: ['Tech Trance', 'Progressive Breaks'],
    evidence: 'The curator lists breakbeat, trance and acid techno on DailyPlaylists.',
    evidenceUrl: 'https://dailyplaylists.com/curators/analog-experience',
    guidance: 'Consider it for underground-leaning tracks. Check the specific playlist, current limits and terms on DailyPlaylists.',
  },
  {
    name: 'Top EDM, Techno & Trance Bangers', kind: 'Playlist', route: 'submission',
    url: 'https://play.soundplate.com/top254', exactStyles: ['Trance', 'Techno'], relatedStyles: ['Tech Trance', 'Hard Trance'],
    evidence: 'Preview the playlist by This Is Evøke on Spotify.',
    evidenceUrl: 'https://open.spotify.com/playlist/4dbZ9Iww6udpsitFnMir9Y',
    guidance: 'This is a broad electronic playlist. The Soundplate form asks for Spotify access and can follow the curator and playlists.',
  },
  {
    name: 'Breaking The Records', kind: 'Playlist', route: 'submission',
    url: 'https://www.beatradar.com/submissions/', exactStyles: ['Breakbeat', 'Breaks'], relatedStyles: ['Progressive Breaks'],
    evidence: 'Preview Beatradar’s breaks and leftfield bass playlist.',
    evidenceUrl: 'https://open.spotify.com/playlist/0VogzKukGOVfsZCf6DKGcK',
    guidance: 'Better for darker breaks. Beatradar directs submissions to SubmitHub; check its current standard-credit intake.',
  },
  {
    name: 'Electronica Breakbeat', kind: 'Playlist', route: 'submission',
    url: 'https://play.soundplate.com/electbbea', exactStyles: ['Breakbeat'], relatedStyles: ['Progressive Breaks', 'Melodic Breaks'],
    evidence: 'Preview the Be Your Own Studio playlist for emotional electronic breakbeat.',
    evidenceUrl: 'https://open.spotify.com/playlist/0OTZZ1ttpOqrrIqx2ZQVBM',
    guidance: 'A related option for melodic breaks. Check what accounts and playlists the Soundplate form will follow before granting access.',
  },
];

const djs: DirectoryEntry[] = [
  {
    name: 'Brenak', kind: 'DJ', route: 'instagram', djTier: 'Specialist',
    url: 'https://www.instagram.com/brenakmusic/', exactStyles: ['Tech Trance'], relatedStyles: ['Hard Trance', 'Trance'],
    evidence: 'This Chilean DJ identifies with tech trance; Beatport lists “Ecstasy” in the style.',
    evidenceUrl: 'https://www.brenak.cl/',
    guidance: 'Listen to “Ecstasy” as a reference before writing a short message.',
  },
  {
    name: 'Josh Dirschka', kind: 'DJ', route: 'instagram', djTier: 'Specialist',
    url: 'https://www.instagram.com/joshdirschka/', exactStyles: ['Tech Trance'], relatedStyles: ['Trance'],
    evidence: 'His artist page describes “Anti Matter” on CRTN Trance as tech trance.',
    evidenceUrl: 'https://linktr.ee/joshdirschka',
    guidance: 'Check “Anti Matter” or his 2026 producer mini-set for a relevant opening line.',
  },
  {
    name: 'Felix R', kind: 'DJ', route: 'instagram', djTier: 'Specialist',
    url: 'https://www.instagram.com/felix_r_music/', exactStyles: ['Tech Trance'], relatedStyles: ['Hardgroove', 'Techno'],
    evidence: 'His release catalog covers tech trance and the crossover with driving techno.',
    evidenceUrl: 'https://www.beatport.com/artist/felix-r/700128',
    guidance: 'Useful if the techno or hardgroove side of your track plays a strong role.',
  },
  {
    name: 'Raul Lee', kind: 'DJ', route: 'instagram', djTier: 'Specialist',
    url: 'https://www.instagram.com/raulleemusic/', exactStyles: ['Tech Trance'], relatedStyles: ['Trance'],
    evidence: 'He has published a set specifically titled Tech Trance.',
    evidenceUrl: 'https://www.youtube.com/watch?v=N5NbCo0SHW0',
    guidance: 'Refer to a moment in the set if you’ve listened to it and found a fit.',
  },
  {
    name: 'Tempo Giusto', kind: 'DJ', route: 'instagram', djTier: 'Established',
    url: 'https://www.instagram.com/tempogiusto/', exactStyles: ['Tech Trance'], relatedStyles: ['Trance', 'Hard Trance'],
    evidence: 'Sonaari’s artist profile describes tech trance and links to his Instagram.',
    evidenceUrl: 'https://sonaari.fi/artists/tempo-giusto/',
    guidance: 'Listen to a recent set and mention a specific track or transition that makes your track a fit.',
  },
  {
    name: 'Mark Sherry', kind: 'DJ', route: 'instagram', djTier: 'Established',
    url: 'https://www.instagram.com/marksherry/', exactStyles: ['Tech Trance'], relatedStyles: ['Hard Trance', 'Trance'],
    evidence: 'His official site describes his role in tech trance and links to his Instagram.',
    evidenceUrl: 'https://www.marksherry.net/',
    guidance: 'Use one private listening link and refer to a specific set or release you have checked.',
  },
  {
    name: 'Retroid', kind: 'DJ', route: 'instagram', djTier: 'Specialist',
    url: 'https://www.instagram.com/retroidmusic/', exactStyles: breaks, relatedStyles: ['Breakbeat', 'Progressive House'],
    evidence: 'His official site links his Instagram and publishes the Revive mixes and a separate promo contact.',
    evidenceUrl: 'https://www.retroidmusic.com/',
    guidance: 'Find a relevant moment in a Revive episode. His official site also lists an email for promos.',
  },
];

// Confirmed submission rules apply to the shortlist and editor as well as the research cards.
function reviewDemoRoute(entry:DirectoryEntry):DirectoryEntry {
  if(entry.kind!=='Label') return entry;
  const checkedAt='2026-12-30';
  switch(entry.name){
    case 'MONOTON:audio':
      return {...entry,checkedAt,guidance:'Manual email only to demo@monoton-audio.de. No automated messages, attachments or DMs. Use the subject “Demo - Artist”. At least two exclusive demos, full-length original tracks only. Use separate private SoundCloud or hearthis.at links with 320 kbps MP3 downloads enabled for two weeks. Include previous labels and your Beatport profile. Do not send previously shared tracks.'};
    case 'Interplay Records':
      return {...entry,checkedAt,guidance:'Use the official form. Submit one track at a time unless pitching an EP or album. Supply a mastered WAV via a streamable, downloadable private link.'};
    case 'We Are Trance':
      return {...entry,checkedAt,guidance:'Use the published A&R email addresses and a private SoundCloud, Dropbox or Google Drive link. Select the appropriate imprint and allow at least 14 working days.'};
    case 'Critical State':
      return {...entry,checkedAt,guidance:'New artists must use the LabelWorx demo box. Email submissions are restricted to previously signed Critical Sounds artists. Verify the current portal first.'};
    case 'Drumcode':
      return {...entry,checkedAt,guidance:'The Drumcode LabelRadar profile indicates a break from demos. Confirm current intake before proceeding.'};
    case '1605':
      return {...entry,checkedAt,guidance:'Beatportal links to the official 1605 LabelRadar portal. Recheck availability there before using credits. Staff email is for business enquiries.'};
    case 'Arcane Music':
      return {...entry,checkedAt,guidance:'The Arcane website links to Tstack. Check the linked portal in A&R Finder for availability and file requirements.'};
    default:return entry;
  }
}

export const outreachDirectory = [...labels, ...outreachLabelExpansion, ...outreachCatalogExpansion, ...technoLabels, ...labelPrestigeExpansion, ...researchLabelExpansion, ...demoRouteExpansion.filter(e=>e.kind==='Label'), ...playlists, ...playlistExpansion, ...djs, ...outreachDjExpansion, ...djTechnoResearch, ...demoRouteExpansion.filter(e=>e.kind==='DJ')].map(reviewDemoRoute);

export function instagramHandle(value: string) {
  try {
    const url = new URL(value);
    if (!['instagram.com', 'www.instagram.com'].includes(url.hostname)) return '';
    const [handle, extra] = url.pathname.split('/').filter(Boolean);
    return handle && !extra && /^[a-z0-9._]{1,30}$/i.test(handle) && !['explore', 'accounts', 'about', 'p', 'reels', 'direct', 'stories'].includes(handle.toLowerCase()) ? handle : '';
  } catch {
    return '';
  }
}

export function findOutreach(kind: OutreachKind, query: string, routeOnly: boolean, includeAdjacent = true, imported: DirectoryEntry[] = []) {
  const terms = termsFor(query);
  const original = normalizeStyle(query);
  const privateByName = new Map(imported.map(row => [normalizeStyle(row.name), row]));
  const catalog = [...outreachDirectory.map(entry => {
    const own = entry.kind === 'Label' ? privateByName.get(normalizeStyle(entry.name)) : undefined;
    return own ? {...entry, relatedStyles: [...(entry.relatedStyles ?? []), ...(own.relatedStyles ?? [])],
      evidence: entry.evidence + ' Your imported reference: ' + own.evidence, importedEvidence: own.importedEvidence} : entry;
  }), ...imported.filter(row => !outreachDirectory.some(entry => entry.kind === row.kind && normalizeStyle(entry.name) === normalizeStyle(row.name)))];
  return catalog.flatMap((entry, order) => {
    if (entry.kind !== kind || (routeOnly && entry.route === 'research')) return [];
    const exact = entry.exactStyles;
    const related = entry.relatedStyles ?? [];
    const direct = exact.find(v=>terms.includes(normalizeStyle(v)));
    const byName = original && [entry.name, instagramHandle(entry.url)].some(value => normalizeStyle(value).includes(original));
    const taggedRelated = includeAdjacent && related.find(v=>terms.includes(normalizeStyle(v)));
    const expanded = includeAdjacent && exact.find(v=>terms.some(term=>adjacent(term,normalizeStyle(v))));
    const match = !terms.length ? 0 : direct ? 3 : byName ? 2 : taggedRelated || expanded ? 1 : 0;
    const matchedTag = direct || taggedRelated || expanded || '';
    const matchBasis = direct ? 'direct' : byName ? 'name' : taggedRelated ? 'related' : expanded ? 'adjacent' : 'unranked';
    if (terms.length && !match && entry.route !== 'editorial') return [];
    return [{entry, match, order, matchedTag, matchBasis}];
  }).sort((a, b) => b.match - a.match || Number(a.entry.route === 'research') - Number(b.entry.route === 'research')
      || Number(a.entry.djTier === 'Established') - Number(b.entry.djTier === 'Established') || a.order - b.order);
}
import {technoLabels} from './technoLabels';
import {normalizeStyle, termsFor, adjacent} from './styleMatching';
import {outreachDjExpansion} from './outreachDjExpansion';
import {outreachLabelExpansion} from './outreachLabelExpansion';
import {playlistExpansion} from './outreachPlaylistExpansion';
import {outreachCatalogExpansion} from './outreachCatalogExpansion';


import {demoRouteExpansion} from './demoRouteExpansion';

import {labelPrestigeExpansion} from './labelPrestigeExpansion';

import {researchLabelExpansion} from './researchLabelExpansion';

import {djTechnoResearch} from './djTechnoResearch';
