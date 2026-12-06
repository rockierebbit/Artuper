import type {DirectoryEntry} from './outreachDirectory';

const soundplateGuidance = 'Review the Spotify permissions and automatic follows on the Soundplate form before connecting.';

export const playlistExpansion: DirectoryEntry[] = [
  {
    name: 'This Is Hard Trance', kind: 'Playlist', route: 'submission',
    url: 'https://play.soundplate.com/tihtrance', exactStyles: ['Hard Trance'], relatedStyles: ['Tech Trance', 'Acid Trance'],
    evidence: 'The Tidy Boys’ Hard Drive curates a dedicated hard-trance playlist.',
    evidenceUrl: 'https://open.spotify.com/playlist/2BPO3IZYcfjmMKaw4A31xB',
    guidance: `Try it for the harder, more propulsive end of tech trance. ${soundplateGuidance}`,
  },
  {
    name: 'Progressively Uplifting Trance', kind: 'Playlist', route: 'submission',
    url: 'https://play.soundplate.com/prouptr', exactStyles: ['Progressive Trance', 'Uplifting Trance'], relatedStyles: ['Tech Trance', 'Trance'],
    evidence: 'Valix curates a progressive and uplifting selection. The pitch page lists a 132 BPM average.',
    evidenceUrl: 'https://open.spotify.com/playlist/02IenuUsWaraFlKB1i37BM',
    guidance: `Consider this for a melodic breakdown and an uplifting payoff. ${soundplateGuidance}`,
  },
  {
    name: 'Running: Hard Techno & Trance', kind: 'Playlist', route: 'submission',
    url: 'https://djktwo.com/playlists/running-hard-techno-trance', exactStyles: ['Hard Techno'], relatedStyles: ['Tech Trance', 'Hard Trance', 'Peak Time Techno'],
    evidence: 'DJ KTWO lists modern trance and peak-time techno and publishes the full tracklist and pitch form.',
    evidenceUrl: 'https://open.spotify.com/playlist/0ffi8Nj5ewojpZLgMwXDtJ',
    guidance: 'Only consider this for high-energy crossover tracks in the curator’s stated 135–150 BPM range. Check current availability on the form.',
  },
  {
    name: 'Trance, Techno & Melodic — Andrew Rayel', kind: 'Playlist', route: 'research',
    url: 'https://open.spotify.com/playlist/7BeAoKCDjGcP2l42PYQRFR', exactStyles: ['Trance'], relatedStyles: ['Tech Trance', 'Melodic Techno'],
    evidence: 'Andrew Rayel’s Spotify selection includes acid, techno and melodic trance crossover.',
    evidenceUrl: 'https://open.spotify.com/embed/playlist/7BeAoKCDjGcP2l42PYQRFR',
    guidance: 'Compare your track with the trance and acid selections. Check the curator’s channels for playlist intake before pitching.',
  },
  {
    name: 'gone city beats — absent.ink', kind: 'Playlist', route: 'submission',
    url: 'https://www.submithub.com/playlister/absent-ink', exactStyles: ['Breakbeat', 'UK Garage', 'IDM'], relatedStyles: ['Progressive Breaks', 'Melodic Breaks', 'Electronica'],
    evidence: 'Absent Ink’s Spotify playlist features breaks, garage, IDM and electronica and lists its SubmitHub route.',
    evidenceUrl: 'https://open.spotify.com/playlist/4coasYEKyDpC1ASFoJnvRU',
    guidance: 'Look for a match with the more atmospheric or leftfield breaks in the playlist. Check current credit options on SubmitHub.',
  },
  {
    name: 'Melodic Breaks, Beats & Beeps', kind: 'Playlist', route: 'submission',
    url: 'https://groover.co/en/influencer/profile/0.progressive-deep-melodic/', exactStyles: ['Melodic Breaks'], relatedStyles: ['Progressive Breaks', 'Breakbeat', 'Electronica', 'UK Garage'],
    evidence: 'The curator asks for emotive electronic tracks with strong atmosphere, often on 2-step rhythms.',
    evidenceUrl: 'https://open.spotify.com/playlist/1pyCSFo9IxdERk4BYocTor',
    guidance: 'Compare with Bicep, Braxton and Jasper Tygner. Groover requires paid credits for a pitch.',
  },
  {
    name: 'Melodic Breaks — The Bicep Sound', kind: 'Playlist', route: 'submission',
    url: 'https://www.submithub.com/direct/irles-music', exactStyles: ['Melodic Breaks'], relatedStyles: ['Progressive Breaks', 'Breakbeat', 'Electronica'],
    evidence: 'Irles Music lists this specialist melodic-breaks playlist on its SubmitHub landing page.',
    evidenceUrl: 'https://open.spotify.com/playlist/0SKbgN2eSF6QcpacWQLwbU',
    guidance: 'A small niche playlist for atmospheric breaks. Check current access and credit options before submitting.',
  },
  {
    name: 'Broken Beat, UK Garage & Jazzy Breaks', kind: 'Playlist', route: 'submission',
    url: 'https://play.soundplate.com/broken370', exactStyles: ['Broken Beat', 'UK Garage', 'Breakbeat'], relatedStyles: ['Progressive Breaks', 'Melodic Breaks'],
    evidence: 'Deep and Rough Records selects broken beats, 2-step and jazz-influenced grooves.',
    evidenceUrl: 'https://open.spotify.com/playlist/2GsdKF8looNYNzyZJ9b7Wx',
    guidance: `Consider only if your track has a swung or UK garage feel. ${soundplateGuidance}`,
  },
  {
    name: 'Bass $ Breaks $ StuStuStutter', kind: 'Playlist', route: 'submission',
    url: 'https://play.soundplate.com/bbstustu', exactStyles: ['Breakbeat', 'Breaks'], relatedStyles: ['Progressive Breaks'],
    evidence: 'Gora & Eloy’s breakbeat playlist leans toward high-energy, bass-heavy club tracks.',
    evidenceUrl: 'https://open.spotify.com/playlist/15BVGlR0GfCP69lb44UHCu',
    guidance: `Compare the drums and energy with the selection, whose pitch page lists a 138 BPM average. ${soundplateGuidance}`,
  },
  {
    name: 'DI.FM — Progressive Breaks', kind: 'Playlist', route: 'research',
    url: 'https://www.di.fm/playlists/progressive-breaks', exactStyles: ['Progressive Breaks'], relatedStyles: ['Melodic Breaks', 'Breakbeat'],
    evidence: 'Johan N. Lecander’s DI.FM playlist covers progressive and liquid breaks.',
    evidenceUrl: 'https://www.di.fm/playlists/progressive-breaks',
    guidance: 'Use this as a genre reference. The playlist page has no published playlist-specific intake.',
  },
  {
    name: 'The Best Melodic House — Magnetic Magazine', kind: 'Playlist', route: 'submission',
    url: 'https://magneticmag.com/2026/09/submit-your-music-to-magnetics-spotify-playlist/', exactStyles: ['Melodic House', 'Organic House', 'Progressive House'],
    evidence: 'The magazine’s list covers melodic, organic and progressive house, including artists such as Volen Sentir and Marsh.',
    evidenceUrl: 'https://open.spotify.com/playlist/0DFG1AuTSRCVOeuFKA26SK',
    guidance: 'The free form asks for one released Spotify track and a short explanation of its fit.',
  },
  {
    name: 'Melodic House — House Music With Love', kind: 'Playlist', route: 'submission',
    url: 'https://www.housemusicwithlove.com/spotify-playlists/', exactStyles: ['Melodic House'], relatedStyles: ['Organic House', 'Progressive House'],
    evidence: 'House Music With Love lists a dedicated melodic-house playlist on its submission page.',
    evidenceUrl: 'https://www.housemusicwithlove.com/spotify-playlists/',
    guidance: 'Select Melodic House on the form and add the Spotify track URL. The curator requires following that playlist through Spotify Connect.',
  },
  {
    name: 'Melodies (Melodic House & Techno)', kind: 'Playlist', route: 'submission',
    url: 'https://play.soundplate.com/melodies', exactStyles: ['Melodic House', 'Melodic Techno'], relatedStyles: ['Progressive House'],
    evidence: 'Ugur Arat’s melodic house and techno selection lists a 123 BPM average on its submission page.',
    evidenceUrl: 'https://open.spotify.com/playlist/23Ja1i2r16thNQmwGUUe6j',
    guidance: `Check the tracklist for the desired balance between house and techno. ${soundplateGuidance}`,
  },
  {
    name: 'Dark & Melodic House/Techno', kind: 'Playlist', route: 'submission',
    url: 'https://play.soundplate.com/dark969', exactStyles: ['Melodic House', 'Melodic Techno'], relatedStyles: ['Progressive House', 'Dark Techno'],
    evidence: 'UXXAR’s selection emphasizes darker melodies, deep basslines and brooding pads.',
    evidenceUrl: 'https://open.spotify.com/playlist/6tN29T2wtxMJau1NLCF0MO',
    guidance: `Consider it for the darker end of melodic house or techno. ${soundplateGuidance}`,
  },
];
