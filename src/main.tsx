import {encodeWavClip} from './clip';
import VideoStudio from './VideoStudio';
import ViralLab from './ViralLab';
import ReleaseCommandCenter from './ReleaseCommandCenter';
import FirstReleaseGuide from './FirstReleaseGuide';
import CampaignPlan, {type CreativeSelection} from './CampaignPlan';
import TrackProfileEditor, {type TrackCorrections} from './TrackProfile';
import OutreachDiscovery from './OutreachDiscovery';
import type {OutreachKind} from './outreachDirectory';
import ReleaseOutreach from './ReleaseOutreach';
import ReleaseProjectsPanel from './ReleaseProjectsPanel';
import useReleaseWorkspace from './useReleaseWorkspace';
import DemoPack from './DemoPack';
import ReleaseJourney, {PromotionDirection, hashForStep, journeyPath, stepFromHash, type JourneyStep} from './ReleaseJourney';
import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';
import './workflow.css';
import './studio-theme.css';
import {analyzeAudio,type AudioReport} from './audio';
import {chooseExcerptStarts,labelResearchStyle} from './analysisEvidence';
const campaignPlans = {
  Meta: {
    audience: 'Start with listeners interested in your genre and similar artists. Focus on the locations where you already see listener activity.',
    first: 'Short vertical video',
    second: 'Alternate hook for the same audience',
    callToAction: 'Hear the track and follow for the next release.',
  },
  YouTube: {
    audience: 'Start with listeners watching videos about your genre and similar artists. Focus on the locations where you already see listener activity.',
    first: 'Main video teaser',
    second: 'Alternate opening for the same audience',
    callToAction: 'Listen to the full track and subscribe for the next release.',
  },
};

const demoLabels = {
  breakWind: {
    name: 'Break Wind Productions',
    catalogue: 'https://breakwindproductions1.bandcamp.com/',
    reference: 'https://www.beatport.com/release/make-the-most-of-everything/6760820',
    fit: 'Bobalino’s “Make the Most of Everything” is a reference point in your catalogue for melodic progressive breakbeat.',
  },
  morphosis: {
    name: 'Morphosis Records',
    catalogue: 'https://linktr.ee/morphosisrecords',
    reference: null,
    fit: 'I thought your catalogue’s focus on progressive house and breaks made this a relevant demo for your team.',
  },
} as const;

type CatalogueLabel = {name: string; source: string; labelId?: string; release: string; year: string; url: string};

type ContactLookup = {sites: {url: string; kind: string}[]; checkedAt: string};

function LabelCatalogue({style, selected, onSelect}: {
  style: string;
  selected: CatalogueLabel | null;
  onSelect: (label: CatalogueLabel) => void;
}) {
  const [query, setQuery] = useState('');
  const [labels, setLabels] = useState<CatalogueLabel[]>([]);
  const [contacts, setContacts] = useState<Record<string, ContactLookup | string>>({});
  const [checking, setChecking] = useState<string | null>(null);

  async function checkContact(id: string) {
    setChecking(id);
    try {
      const response = await fetch('/label-contact?' + new URLSearchParams({id}));
      if (!response.ok) throw new Error(await response.text());
      const contact: ContactLookup = await response.json();
      setContacts(previous => ({...previous, [id]: contact}));
    } catch (error) {
      setContacts(previous => ({...previous, [id]: error instanceof Error ? error.message : 'Contact lookup failed.'}));
    } finally {
      setChecking(null);
    }
  }

  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  async function search() {
    setBusy(true);
    setStatus('Searching the catalogue…');
    setLabels([]);
    try {
      const response = await fetch('/labels?' + new URLSearchParams({style: (query || style).trim()}));
      if (!response.ok) throw new Error(await response.text());
      const matches: CatalogueLabel[] = await response.json();
      setLabels(matches);
      setStatus(matches.length ? '' : 'No releases found under this style in the catalogue. Try a related style.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Catalogue lookup failed.');
    } finally {
      setBusy(false);
    }
  }

  return <div>
    <h4>Find labels in the catalogue</h4>
    <label>Catalogue style<input value={query} placeholder={style || 'e.g. Progressive Breaks'} onChange={event => setQuery(event.target.value)} /></label>
    <button type="button" disabled={busy || !(query || style).trim()} onClick={search}>Search catalogue</button>
    <p role="status">{status}</p>
    {labels.length > 0 && <ul>{labels.map(label => <li key={label.name}>
      <strong>{label.name}</strong> · <a href={label.url} target="_blank" rel="noreferrer">{label.release}{label.year ? ' (' + label.year + ')' : ''}</a>
      {' · ' + label.source + ' · Demo submissions unverified '}
      {label.labelId && <button type="button" disabled={checking !== null} onClick={() => checkContact(label.labelId!)}>
        {checking === label.labelId ? 'Checking…' : 'Find label links'}
      </button>}
      {label.labelId && contacts[label.labelId] && <LabelContact outcome={contacts[label.labelId]} />}
      <button type="button" aria-pressed={selected?.name === label.name && selected?.url === label.url} onClick={() => onSelect(label)}>
        {selected?.name === label.name && selected?.url === label.url ? 'Selected' : 'Use label'}
      </button>
    </li>)}</ul>}
  </div>;
}

function LabelContact({outcome}: {outcome: ContactLookup | string}) {
  if (typeof outcome === 'string') return <p role="status">{outcome}</p>;
  const checked = new Date(outcome.checkedAt).toLocaleDateString();
  return <div role="status">
    {outcome.sites.length ? outcome.sites.map(site => <p key={site.url}>
      <a href={site.url} target="_blank" rel="noreferrer">{site.kind}</a>
    </p>) : <p>No label profiles listed in MusicBrainz.</p>}
    <small>Catalogue links checked {checked}. Demo submissions unverified.</small>
  </div>;
}

function CampaignPreview({ artist, filename, channel, clip, style }: {
  artist: string;
  filename: string;
  channel: keyof typeof campaignPlans;
  clip: Clip | null;
  style: string;
}) {
  const [copyStatus, setCopyStatus] = useState('');
  const [destination, setDestination] = useState<'Label' | 'Playlist' | 'Ad'>('Label');
  const [catalogueLabel, setCatalogueLabel] = useState<CatalogueLabel | null>(null);
  const [labelId, setLabelId] = useState<keyof typeof demoLabels | ''>('');
  const [edits, setEdits] = useState<Record<string, string | undefined>>({});
  const label = catalogueLabel ? {
    name: catalogueLabel.name,
    catalogue: catalogueLabel.url,
    reference: null,
    fit: 'I came across “' + catalogueLabel.release + '” in your catalogue and thought this track might be a fit.',
  } : labelId ? demoLabels[labelId] : null;
  const draftKey = destination === 'Label' ? 'Label:' + (catalogueLabel ? catalogueLabel.name + ':' + catalogueLabel.url : labelId) : destination;
  const [link, setLink] = useState('');
  const draftField = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    if (catalogueLabel && destination === 'Label') {
      draftField.current?.focus();
    }
  }, [catalogueLabel, destination]);
  const plan = campaignPlans[channel];
  const title = filename.replace(/\.[^.]+$/, '').trim().replace(/^.+?\s+[-–—]\s+/, '') || filename;
  const track = '“' + title + '” by ' + artist;
  const genreLead = style ? 'a ' + style + ' track' : 'a new track';
  const teaser = clip ? ' Start with ' + timestamp(clip.start) + '–' + timestamp(clip.end) + ' for a short preview.' : '';
  const listeningLink = link.trim() ? '\n\nListen: ' + link.trim() : '';
  const drafts = {
    Label: (label ? 'Hi ' + label.name + ' team,\n\n' : 'Hi, ') + 'I’d like to share ' + track + ', ' + genreLead + ' for your consideration.' + (label ? ' ' + label.fit : '') + teaser + listeningLink + '\n\nThanks for listening,\n' + artist,
    Playlist: 'Hi, I’m sharing ' + track + ', ' + genreLead + ' that may fit your playlist.' + teaser + listeningLink + '\n\nThanks for considering it.',
    Ad: 'Discover ' + track + (style ? ' · ' + style : '') + '. ' + plan.callToAction + listeningLink,
  };
  const draftText = edits[draftKey] ?? drafts[destination];

  async function copyDraft() {
    try {
      await navigator.clipboard.writeText(draftText);
      setCopyStatus('Draft copied.');
    } catch {
      setCopyStatus('Select the draft text to copy it manually.');
    }
  }

  return (
    <div>
      <h4>Promotion copy</h4>
      <label>Listening link<input type="url" value={link} placeholder="Private stream or release URL" onChange={event => {
        setLink(event.target.value);
        setCopyStatus('');
      }} /></label>
      <label>Draft for<select value={destination} onChange={event => {
        setDestination(event.target.value as typeof destination);
        setCopyStatus('');
      }}>
        <option>Label</option><option>Playlist</option><option>Ad</option>
      </select></label>
      {destination === 'Label' && <>
        {location.origin === 'http://127.0.0.1:8765' && <LabelCatalogue style={style} selected={catalogueLabel} onSelect={match => {
          setCatalogueLabel(match);
          setCopyStatus('');
        }} />}
        <label>Label<select value={catalogueLabel ? 'catalogue' : labelId} onChange={event => {
          setCatalogueLabel(null);
          setLabelId(event.target.value as typeof labelId);
          setCopyStatus('');
        }}>
          <option value="">General label pitch</option>
          {catalogueLabel && <option value="catalogue">{catalogueLabel.name} ({catalogueLabel.source})</option>}
          {Object.entries(demoLabels).map(([id, entry]) => <option key={id} value={id}>{entry.name}</option>)}
        </select></label>
        {label && <p>
          <a href={label.catalogue} target="_blank" rel="noreferrer">{catalogueLabel ? catalogueLabel.source + ' reference release' : 'Official label profile'}</a>
          {label.reference && <> · <a href={label.reference} target="_blank" rel="noreferrer">Reference release</a></>}
        </p>}
      </>}
      {catalogueLabel && destination === 'Label' && <p role="status">Pitch for {catalogueLabel.name}</p>}
      <label>Draft text<textarea ref={draftField} rows={7} style={{width: '100%', boxSizing: 'border-box'}} value={draftText} onChange={event => {
        const value = event.target.value;
        setEdits(previous => ({...previous, [draftKey]: value}));
        setCopyStatus('');
      }} /></label>
      <button type="button" onClick={copyDraft}>Copy draft</button>
      {edits[draftKey] !== undefined && <button type="button" onClick={() => {
        setEdits(previous => ({...previous, [draftKey]: undefined}));
        setCopyStatus('');
      }}>Reset draft</button>}
      <p role="status">{copyStatus}</p>
      <small>Local preview only. Nothing launched or saved.</small>
    </div>
  );
}

// Sample log-spaced frequency bins across the full track using Hann-windowed Goertzel estimates.
async function createSpectrogram(file: File) {
  const context = new AudioContext();
  try {
    const audio = await context.decodeAudioData(await file.arrayBuffer());
    const width = 384;
    const height = 48;
    const size = 4096;
    const bins = Array.from({length: height}, (_, y) => {
      const hz = 40 * (12000 / 40) ** (1 - y / (height - 1));
      return 2 * Math.cos(2 * Math.PI * hz / audio.sampleRate);
    });
    const window = Float32Array.from({length: size}, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (size - 1)));
    const left = audio.getChannelData(0);
    const right = audio.numberOfChannels > 1 ? audio.getChannelData(1) : left;
    const frame = new Float32Array(size);
    const levels = new Float32Array(width * height);
    let peak = -120;
    for (let x = 0; x < width; x++) {
      const start = Math.round((x + 0.5) * audio.length / width) - size / 2;
      for (let i = 0; i < size; i++) frame[i] = ((left[start + i] ?? 0) + (right[start + i] ?? 0)) * 0.5 * window[i];
      for (let y = 0; y < height; y++) {
        const coefficient = bins[y];
        let previous = 0;
        let older = 0;
        for (let i = 0; i < size; i++) {
          const value = frame[i] + coefficient * previous - older;
          older = previous;
          previous = value;
        }
        const power = previous ** 2 + older ** 2 - coefficient * previous * older;
        const level = 10 * Math.log10(Math.max(1e-12, power / size ** 2));
        levels[y * width + x] = level;
        peak = Math.max(peak, level);
      }
    }
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const paint = canvas.getContext('2d');
    if (!paint) return '';
    const image = paint.createImageData(width, height);
    for (let i = 0; i < levels.length; i++) {
      const energy = Math.max(0, Math.min(1, (levels[i] - Math.max(-65, peak - 55)) / 55));
      const peakEnergy = energy ** 4;
      image.data.set([9 + 42 * energy + 184 * peakEnergy, 20 + 175 * energy + 57 * peakEnergy, 40 + 154 * energy + 52 * peakEnergy, 255], i * 4);
    }
    paint.putImageData(image, 0, 0);
    return canvas.toDataURL();
  } finally {
    await context.close();
  }
}

const subgenres: Record<string, string[]> = {
  breakbeat: ['progressive breaks', 'nu skool breaks', 'electro breaks'],
  techno: ['melodic techno', 'peak-time techno', 'hypnotic techno', 'industrial techno', 'hard techno', 'minimal techno', 'dub techno', 'acid techno', 'Detroit techno', 'Schranz', 'hardgroove', 'raw techno', 'dark techno', 'psy-techno'],
  trance: ['progressive trance', 'uplifting trance', 'psytrance', 'tech trance', 'hard trance', 'vocal trance', 'acid trance', 'neo rave', 'hard dance', 'hard bounce'],
  house: ['deep house', 'progressive house', 'tech house', 'acid house', 'afro house', 'organic house', 'melodic house'],
  'drum and bass': ['liquid drum and bass', 'neurofunk', 'jungle', 'jump-up drum and bass'],
  ambient: ['dark ambient', 'drone ambient', 'ambient techno'],
  dubstep: ['deep dubstep', 'melodic dubstep', 'brostep'],
  electropop: ['synthpop', 'dance pop', 'synthwave'],
};

const discogsStyles: Record<string, string[]> = {
  "Blues": ["Boogie Woogie","Chicago Blues","Country Blues","Delta Blues","Electric Blues","Harmonica Blues","Jump Blues","Louisiana Blues","Modern Electric Blues","Piano Blues","Rhythm & Blues","Texas Blues"],
  "Brass & Military": ["Brass Band","Marches","Military"],
  "Children's": ["Educational","Nursery Rhymes","Story"],
  "Classical": ["Baroque","Choral","Classical","Contemporary","Impressionist","Medieval","Modern","Neo-Classical","Neo-Romantic","Opera","Post-Modern","Renaissance","Romantic"],
  "Electronic": ["Abstract","Acid","Acid House","Acid Jazz","Ambient","Bassline","Beatdown","Berlin-School","Big Beat","Bleep","Breakbeat","Breakcore","Breaks","Broken Beat","Chillwave","Chiptune","Dance-pop","Dark Ambient","Darkwave","Deep House","Deep Techno","Disco","Disco Polo","Donk","Downtempo","Drone","Drum n Bass","Dub","Dub Techno","Dubstep","Dungeon Synth","EBM","Electro","Electro House","Electroclash","Euro House","Euro-Disco","Eurobeat","Eurodance","Experimental","Freestyle","Future Jazz","Gabber","Garage House","Ghetto","Ghetto House","Glitch","Goa Trance","Grime","Halftime","Hands Up","Happy Hardcore","Hard House","Hard Techno","Hard Trance","Hardcore","Hardstyle","Hi NRG","Hip Hop","Hip-House","House","IDM","Illbient","Industrial","Italo House","Italo-Disco","Italodance","Jazzdance","Juke","Jumpstyle","Jungle","Latin","Leftfield","Makina","Minimal","Minimal Techno","Modern Classical","Musique Concrète","Neofolk","New Age","New Beat","New Wave","Noise","Nu-Disco","Power Electronics","Progressive Breaks","Progressive House","Progressive Trance","Psy-Trance","Rhythmic Noise","Schranz","Sound Collage","Speed Garage","Speedcore","Synth-pop","Synthwave","Tech House","Tech Trance","Techno","Trance","Tribal","Tribal House","Trip Hop","Tropical House","UK Garage","Vaporwave"],
  "Folk, World, & Country": ["African","Bluegrass","Cajun","Canzone Napoletana","Catalan Music","Celtic","Country","Fado","Flamenco","Folk","Gospel","Highlife","Hillbilly","Hindustani","Honky Tonk","Indian Classical","Laïkó","Nordic","Pacific","Polka","Raï","Romani","Soukous","Séga","Volksmusik","Zouk","Éntekhno"],
  "Funk / Soul": ["Afrobeat","Boogie","Contemporary R&B","Disco","Free Funk","Funk","Gospel","Neo Soul","New Jack Swing","P.Funk","Psychedelic","Rhythm & Blues","Soul","Swingbeat","UK Street Soul"],
  "Hip Hop": ["Bass Music","Boom Bap","Bounce","Britcore","Cloud Rap","Conscious","Crunk","Cut-up/DJ","DJ Battle Tool","Electro","G-Funk","Gangsta","Grime","Hardcore Hip-Hop","Horrorcore","Instrumental","Jazzy Hip-Hop","Miami Bass","Pop Rap","Ragga HipHop","RnB/Swing","Screw","Thug Rap","Trap","Trip Hop","Turntablism"],
  "Jazz": ["Afro-Cuban Jazz","Afrobeat","Avant-garde Jazz","Big Band","Bop","Bossa Nova","Contemporary Jazz","Cool Jazz","Dixieland","Easy Listening","Free Improvisation","Free Jazz","Fusion","Gypsy Jazz","Hard Bop","Jazz-Funk","Jazz-Rock","Latin Jazz","Modal","Post Bop","Ragtime","Smooth Jazz","Soul-Jazz","Space-Age","Swing"],
  "Latin": ["Afro-Cuban","Baião","Batucada","Beguine","Bolero","Boogaloo","Bossanova","Cha-Cha","Charanga","Compas","Cubano","Cumbia","Descarga","Forró","Guaguancó","Guajira","Guaracha","MPB","Mambo","Mariachi","Merengue","Norteño","Nueva Cancion","Pachanga","Porro","Ranchera","Reggaeton","Rumba","Salsa","Samba","Son","Son Montuno","Tango","Tejano","Vallenato"],
  "Non-Music": ["Audiobook","Comedy","Dialogue","Education","Field Recording","Interview","Monolog","Poetry","Political","Promotional","Radioplay","Religious","Spoken Word"],
  "Pop": ["Ballad","Bollywood","Bubblegum","Chanson","City Pop","Europop","Indie Pop","J-pop","K-pop","Kayōkyoku","Light Music","Music Hall","Novelty","Parody","Schlager","Vocal"],
  "Reggae": ["Calypso","Dancehall","Dub","Lovers Rock","Ragga","Reggae","Reggae-Pop","Rocksteady","Roots Reggae","Ska","Soca"],
  "Rock": ["AOR","Acid Rock","Acoustic","Alternative Rock","Arena Rock","Art Rock","Atmospheric Black Metal","Avantgarde","Beat","Black Metal","Blues Rock","Brit Pop","Classic Rock","Coldwave","Country Rock","Crust","Death Metal","Deathcore","Deathrock","Depressive Black Metal","Doo Wop","Doom Metal","Dream Pop","Emo","Ethereal","Experimental","Folk Metal","Folk Rock","Funeral Doom Metal","Funk Metal","Garage Rock","Glam","Goregrind","Goth Rock","Gothic Metal","Grindcore","Grunge","Hard Rock","Hardcore","Heavy Metal","Indie Rock","Industrial","Krautrock","Lo-Fi","Lounge","Math Rock","Melodic Death Metal","Melodic Hardcore","Metalcore","Mod","Neofolk","New Wave","No Wave","Noise","Noisecore","Nu Metal","Oi","Parody","Pop Punk","Pop Rock","Pornogrind","Post Rock","Post-Hardcore","Post-Metal","Post-Punk","Power Metal","Power Pop","Power Violence","Prog Rock","Progressive Metal","Psychedelic Rock","Psychobilly","Pub Rock","Punk","Rock & Roll","Rockabilly","Shoegaze","Ska","Sludge Metal","Soft Rock","Southern Rock","Space Rock","Speed Metal","Stoner Rock","Surf","Symphonic Rock","Technical Death Metal","Thrash","Twist","Viking Metal","Yé-Yé"],
  "Stage & Screen": ["Musical","Score","Soundtrack","Theme"],
};

type MusicTags = NonNullable<AudioReport['musicTags']>;
type AudioClassifier = (samples: Float32Array, labels: string[], options: {hypothesis_template: string}) => Promise<{label: string; score: number}[]>;
let classifier: Promise<AudioClassifier> | undefined;

async function classifyMusic(file: File, progress: (message:string)=>void = ()=>{}, isActive:()=>boolean = ()=>true): Promise<MusicTags> {
  const context = new OfflineAudioContext(1, 1, 48000);
  const audio = await context.decodeAudioData(await file.arrayBuffer());
  const length = Math.min(audio.length, 48000 * 10);
  const channels = Array.from({length: audio.numberOfChannels}, (_, i) => audio.getChannelData(i));
  // Estimate section energy using samples at a low rate. Quiet intros and silent
  // gaps should not dominate the genre vote; retain spatial coverage.
  const levels:number[]=[];
  for(let second=0;second<Math.ceil(audio.duration);second++){
    let power=0,count=0;
    const start=second*audio.sampleRate,end=Math.min(audio.length,start+audio.sampleRate);
    for(let i=start;i<end;i+=64){
      for(const channel of channels){power+=channel[i]**2;count++;}
    }
    levels.push(Math.sqrt(power/Math.max(1,count)));
  }
  const starts = chooseExcerptStarts(levels,audio.duration).map(time=>Math.max(0,Math.min(audio.length-length,Math.round(time*audio.sampleRate))));
  if(!starts.length)return {genre:'Unclear',mood:'Unclear',style:'Unclear',candidates:[]};
  progress('Loading the local genre model. The first download may take a few minutes.');
  if (!classifier) {
    const moduleUrl = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.0.0';
    classifier = import(/* @vite-ignore */ moduleUrl).then(({pipeline}) => pipeline('zero-shot-audio-classification', 'Xenova/clap-htsat-unfused', {device: 'wasm', dtype: 'q8', revision: 'c28f2883575e590e04d3146ff0713c2448d691ba'})).catch(error => {
      classifier = undefined;
      throw error;
    });
  }
  const predict = await classifier;
  const checkActive=()=>{if(!isActive())throw new DOMException('Track changed','AbortError');};
  checkActive();
  // Discogs style vocabulary from the Essentia model metadata (400 classes).
  const genres = Object.keys(discogsStyles).concat('other music');
  const moods = ['energetic', 'euphoric', 'dark', 'dreamy', 'calm', 'melancholic', 'tense', 'playful', 'uplifting', 'neutral'];
  const scores = new Map<string, number>();
  const options = {hypothesis_template: 'A music track with a {} sound.'};
  const excerpts: Float32Array[] = [];
  for (const [index,start] of starts.entries()) {
    progress('Analysing genre and mood · excerpt '+(index+1)+' of '+starts.length);
    const samples = new Float32Array(length);
    for (const channel of channels) {
      for (let i = 0; i < length; i++) samples[i] += channel[start + i] / channels.length;
    }
    excerpts.push(samples);
    // Genre and mood are independent questions; do not make them compete in one softmax.
    for (const labels of [genres, moods]) {
      checkActive();
      for (const {score, label} of await predict(samples, labels, options)) {
        scores.set(label, (scores.get(label) ?? 0) + score);
      }
    }
  }
  function suggest(labels: string[], fallback: string, showAlternatives = false) {
    const ranked = labels.map(label => ({label, score: scores.get(label) ?? 0})).sort((a, b) => b.score - a.score);
    const [first, second] = ranked;
    if (first.score <= 0) return 'Unclear';
    if (first.label === fallback) return 'Unclear';
    if (showAlternatives && (second.label === fallback || first.score < second.score * 1.2)) {
      const alternatives = ranked.filter(item => item.label !== fallback && item.score > 0).slice(0, 2);
      if (!alternatives.length) return 'Unclear';
      return alternatives.map(item => item.label).join(' / ') + ' (tentative)';
    }
    if (first.score < second.score * 1.2) return second.label === fallback ? 'Unclear' : first.label + ' / ' + second.label;
    return first.label;
  }
  const genre = suggest(genres, 'other music', true);
  const mood = suggest(moods, 'neutral');
  const familyText = genre.replace(' (tentative)', '');
  const comparisonFamilies = Object.keys(discogsStyles).filter(family=>familyText===family||familyText.startsWith(family+' / ')||familyText.endsWith(' / '+family));
  if (!comparisonFamilies.length) return {genre, mood, style: 'Unclear', candidates: []};
  const candidates = [...new Set(comparisonFamilies.flatMap(family => [
    ...discogsStyles[family],
    ...(family === 'Electronic' ? Object.values(subgenres).flat() : []),
  ]).map(style => style.toLowerCase()))];
  let style = 'Unclear';
  let alternatives: MusicTags['candidates'] = [];
  if (candidates.length) {
    const broadLabels = comparisonFamilies.map(family=>family.toLowerCase());
    const labels = [...new Set([...candidates, ...broadLabels])];
    const totals = new Map<string, number>();
    const votes = new Map<string, number>();
    for (const [index,samples] of excerpts.entries()) {
      progress('Comparing subgenres · excerpt '+(index+1)+' of '+excerpts.length);
      checkActive();
      const ranked = await predict(samples, labels, {hypothesis_template: 'A music track in the style of {}.'});
      if (ranked[0]) votes.set(ranked[0].label, (votes.get(ranked[0].label) ?? 0) + 1);
      for (const {label, score} of ranked) totals.set(label, (totals.get(label) ?? 0) + score);
    }
    const score = (label: string) => totals.get(label) ?? 0;
    const ordered = candidates.filter(label => score(label) > 0).sort((a, b) => score(b) - score(a));
    const [first, second] = ordered;
    alternatives = ordered.slice(0, 3).map(label => ({label, votes: votes.get(label) ?? 0, excerpts: excerpts.length}));
    if (first) {
      const alternative = second && score(first) < 1.2 * score(second) ? ' / ' + second : '';
      const broadMatch = broadLabels.some(family => score(family) >= score(first));
      const agreement = (votes.get(first) ?? 0) >= Math.floor(excerpts.length / 2) + 1;
      style = broadMatch || !agreement || alternative ? 'Unclear' : first;
    }
  }
  return {genre, mood, style, candidates: alternatives};
}

type Clip = AudioReport['profile']['clips'][number];

function timestamp(seconds: number) {
  return Math.floor(seconds / 60) + ':' + (seconds % 60).toFixed(1).padStart(4, '0');
}

function AudioAnalysis({file, onSelection, onAnalysis, corrections, initialReport, initialClip, active}: {
  file: File;
  onSelection: (clip: Clip | null) => void;
  onAnalysis: (report: AudioReport | null) => void;
  corrections: TrackCorrections | null;
  initialReport: AudioReport | null;
  initialClip: Clip | null;
  active: boolean;
}) {
  const [url, setUrl] = useState('');
  const [spectrum, setSpectrum] = useState('');
  const [discogs, setDiscogs] = useState('');
  const localModel = location.origin === 'http://127.0.0.1:8765';
  const [tags, setTags] = useState<MusicTags | null>(initialReport?.musicTags ?? null);
  const [tagStatus, setTagStatus] = useState('');
  const [showSpectrum, setShowSpectrum] = useState(true);
  const [report, setReport] = useState<AudioReport | null>(initialReport);
  const [readingSavedMetrics, setReadingSavedMetrics] = useState(false);
  const [clip, setClip] = useState<Clip | null>(initialClip);
  const [position, setPosition] = useState(0);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const player = React.useRef<HTMLAudioElement>(null);
  const stopAt = React.useRef<number | null>(null);
  const clipDrag = React.useRef<{original: Clip; pointerX: number; width: number} | null>(null);

  React.useEffect(() => {
    if (!active) player.current?.pause();
  }, [active]);

  React.useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  const restoredAnalysis = React.useRef(initialReport !== null);
  React.useEffect(() => {
    if (!restoredAnalysis.current) return;
    let active = true;
    createSpectrogram(file).then(spectrum => {
      if (active) setSpectrum(spectrum);
    }).catch(() => undefined);
    return () => {active = false;};
  }, [file]);

  React.useEffect(() => onSelection(clip), [clip, onSelection]);
  React.useEffect(() => onAnalysis(report), [report, onAnalysis]);

  const savedReportNeedsMetrics = report !== null && report.lufs === undefined;
  React.useEffect(() => {
    if (!active || !savedReportNeedsMetrics) return;
    let current = true;
    setReadingSavedMetrics(true);
    analyzeAudio(file).then(measured => {
      if (current) setReport(previous => previous?.lufs === undefined && previous ? {
        ...previous, lufs: measured.lufs,
        profile: {...previous.profile, key: measured.profile.key, keyMargin: measured.profile.keyMargin},
      } : previous);
    }).catch(() => undefined).finally(() => {
      if (current) setReadingSavedMetrics(false);
    });
    return () => {current = false; setReadingSavedMetrics(false);};
  }, [active, file, savedReportNeedsMetrics]);

  const autoStarted = React.useRef(false);
  const running = React.useRef(false);
  const alive = React.useRef(true);
  React.useEffect(()=>{alive.current=true; return ()=>{alive.current=false};},[]);
  React.useEffect(()=>{
    if(active && !autoStarted.current && !report && !running.current){
      autoStarted.current=true;
      void run();
    }
  },[active]);
  async function run(retryStyle = false) {
    if(running.current)return;
    running.current=true;
    autoStarted.current=true;
    setBusy(true);
    setError('');
    if(!retryStyle)setSpectrum('');
    if(!retryStyle){setTags(null);setDiscogs('');}
    setTagStatus(retryStyle ? 'Preparing genre analysis…' : 'Measuring tempo, key and loudness…');
    if(!retryStyle){setPosition(0);stopAt.current=null;}
    try {
      // Allow the loading state to paint before CPU-heavy local processing.
      await new Promise<void>(resolve=>setTimeout(resolve,0));
      const result = retryStyle && report ? report : await analyzeAudio(file);
      if(!alive.current)return;
      if(!retryStyle){
        setReport(result);
        setClip(previous => previous && previous.end <= result.duration ? previous : result.profile.clips[0] ?? null);
        // Measurements are usable immediately. The spectrogram is optional.
        void createSpectrogram(file).then(image=>{if(alive.current)setSpectrum(image)}).catch(()=>undefined);
      }
      if (localModel) {
        setTagStatus('Identifying your track’s style…');
        try {
          const response = await fetch('/analyze', {method: 'POST', body: file, headers: {'Content-Type': 'application/octet-stream'}});
          const styles = await response.text();
          if (!response.ok) throw new Error(styles);
          setDiscogs(styles);
          setTagStatus('');
        } catch (error) {
          setTagStatus(error instanceof Error ? error.message : 'Local analysis unavailable.');
        }
      } else if (corrections?.style && !retryStyle) {
        setTagStatus('Your campaign will use the confirmed style.');
      } else if (result.rmsDb < -60 || result.duration < 1) {
        setTagStatus('This audio is too quiet or too short to suggest a genre.');
      } else {
        setTagStatus('Identifying genre and mood. The first run downloads the model.');
        try {
          const suggestions = await classifyMusic(file,message=>{if(alive.current)setTagStatus(message);},()=>alive.current);
          if(!alive.current)return;
          setTags(suggestions);
          const detectedStyle = suggestions.style !== 'Unclear' ? suggestions.style : undefined;
          setReport(previous => previous ? {...previous, detectedStyle, musicTags: suggestions} : previous);
          setTagStatus('');
        } catch (error) {
          if(!alive.current)return;
          classifier = undefined;
          console.error('Artuper genre analysis failed', error);
          setTagStatus('The local genre model could not load or run. Audio measurements are still available. Confirm the style manually or retry on a desktop browser.');
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read the audio file. Try a WAV or MP3.');
      setTagStatus('');
    } finally {
      running.current=false;
      if(alive.current)setBusy(false);
    }
  }

  function seek(time: number) {
    const audio = player.current;
    if (!audio) return;
    stopAt.current = null;
    audio.currentTime = time;
    setPosition(time);
  }

  function playClip() {
    const audio = player.current;
    if (!audio || !clip) return;
    seek(clip.start);
    stopAt.current = clip.end;
    void audio.play().catch(() => {
      stopAt.current = null;
      setError('Could not play the clip. Try using the audio player.');
    });
  }

  async function downloadClip() {
    if (!clip) return;
    setExporting(true);
    setError('');
    try {
      const context = new AudioContext();
      let wav: ArrayBuffer;
      try {
        const audio = await context.decodeAudioData(await file.arrayBuffer());
        wav = encodeWavClip(audio, clip.start, clip.end);
      } finally {
        await context.close();
      }
      const link = document.createElement('a');
      const downloadUrl = URL.createObjectURL(new Blob([wav], {type: 'audio/wav'}));
      link.href = downloadUrl;
      const title = file.name.replace(/\.[^.]+$/, '');
      link.download = title + ' - teaser ' + clip.start.toFixed(1) + '-' + clip.end.toFixed(1) + 's.wav';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 30000);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not save the clip.');
    } finally {
      setExporting(false);
    }
  }

  function updatePosition(event: React.SyntheticEvent<HTMLAudioElement>) {
    const audio = event.currentTarget;
    const end = stopAt.current;
    if (end !== null && audio.currentTime >= end) {
      audio.pause();
      seek(end);
    }
    setPosition(audio.currentTime);
  }

  const duration = report?.duration ?? 0;
  const x = (seconds: number) => duration > 0 ? 384 * seconds / duration : 0;
  // Suppress weak rhythm estimates until the detector is validated against known tempos.
  const tempo = report && report.confidence >= 0.25 ? report.bpm : null;
  const tempoText = corrections?.bpm != null ? corrections.bpm + ' BPM (confirmed)' : tempo === null ? 'Uncertain' : tempo + ' BPM (estimated)';
  const keyText = report?.profile.key
    ? report.profile.key + (report.profile.keyMargin < 0.04 ? ' · low confidence' : '')
    : 'Undetermined';
  const lufsText = typeof report?.lufs === 'number' ? report.lufs.toFixed(1) + ' LUFS'
    : readingSavedMetrics ? 'Measuring…' : savedReportNeedsMetrics ? 'Run analysis again' : 'Unavailable';

  return (
    <div>
      <button className={report ? undefined : 'workspace-button-primary'} disabled={busy || readingSavedMetrics} onClick={()=>void run()}>
        {busy ? 'Analysing track…' : report ? 'Run analysis again' : 'Analyse track'}
      </button>
      {error && <p role="alert">{error}</p>}
      {tagStatus && <p role="status">{tagStatus}</p>}
      {report && <div>
        <dl className="workflow-summary" aria-label="Track measurements">
          <div className="workflow-stat"><dt>Tempo</dt><dd>{tempoText}</dd></div>
          <div className="workflow-stat"><dt>Estimated key</dt><dd>{keyText}</dd></div>
          <div className="workflow-stat"><dt>Integrated loudness</dt><dd>{lufsText}</dd></div>
        </dl>
        {!corrections?.bpm && report.tempoCandidates && report.tempoCandidates.length>1 && <p className="outreach-method">
          {report.tempoAmbiguous ? 'Half/double-time interpretation may be ambiguous. ' : 'Other supported tempo estimates: '}
          {report.tempoCandidates.slice(1).map(c=>c.bpm+' BPM').join(' · ')}. Confirm the tempo if you know it.
        </p>}
        <h3>Preview the suggested clips</h3>
        <p>Choose a clip near a memorable moment, such as a bass entry or drop. Drag the selection to move it, or use the sliders to set its start and end.</p>
        {spectrum && <button type="button" onClick={() => setShowSpectrum(!showSpectrum)}>{showSpectrum ? 'Show waveform' : 'Show spectrogram'}</button>}
        {spectrum && showSpectrum && <small>Brighter areas show stronger frequencies. Click the plot to jump to that point in the track.</small>}
        <svg className="studio-waveform" viewBox="0 0 384 80" width="100%" role="img" aria-label={spectrum && showSpectrum ? 'Spectrogram with clip selection and playback position' : 'Waveform with clip selection and playback position'} onClick={event => {
          const bounds = event.currentTarget.getBoundingClientRect();
          seek(duration * Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)));
        }}>
          {spectrum && showSpectrum && <image href={spectrum} width="384" height="80" preserveAspectRatio="none" />}
          {(!spectrum || !showSpectrum) && report.waveform.map((value, i) => <rect key={i} x={i * 4} y={40 - Math.min(39, value * 39)} width="3" height={Math.max(1, Math.min(78, value * 78))} fill="var(--studio-accent)" fillOpacity=".76" />)}
          {report.profile.clips.map(candidate => <rect key={candidate.start} x={x(candidate.start)} y="2" width={x(candidate.end - candidate.start)} height="76" fill="none" stroke="var(--studio-muted)" strokeDasharray="2 3" pointerEvents="none" />)}
          {clip && <rect x={x(clip.start)} y="2" width={x(clip.end - clip.start)} height="76" fill="var(--studio-accent)" fillOpacity=".18" stroke="var(--studio-accent)" strokeWidth="1.5"
            style={{cursor: 'grab', touchAction: 'none'}}
            onClick={event => event.stopPropagation()}
            onPointerDown={event => {
              if (event.button !== 0) return;
              const svg = event.currentTarget.ownerSVGElement;
              const width = svg?.getBoundingClientRect().width ?? 0;
              if (!width) return;
              clipDrag.current = {original: clip, pointerX: event.clientX, width};
              event.currentTarget.setPointerCapture(event.pointerId);
              player.current?.pause();
              stopAt.current = null;
            }}
            onPointerMove={event => {
              const drag = clipDrag.current;
              if (!drag || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
              const length = drag.original.end - drag.original.start;
              const offset = (event.clientX - drag.pointerX) * duration / drag.width;
              const start = Math.max(0, Math.min(duration - length, drag.original.start + offset));
              setClip({...drag.original, start, end: start + length});
            }}
            onPointerUp={event => {
              if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
              clipDrag.current = null;
              seek(clip.start);
            }}
            onLostPointerCapture={() => {clipDrag.current = null;}}
          />}
          {clip && [clip.start, clip.end].map((time, index) => <line key={index} x1={x(time)} x2={x(time)} y1="0" y2="80" stroke="var(--studio-accent)" strokeWidth="2" pointerEvents="none" />)}
          <line x1={x(position)} x2={x(position)} y1="0" y2="80" stroke="white" strokeWidth="2" pointerEvents="none" />
        </svg>
        <div style={{display: 'flex', justifyContent: 'space-between'}}><small>0:00</small><small>{timestamp(duration / 2)}</small><small>{timestamp(duration)}</small></div>
        <audio ref={player} src={url} controls onTimeUpdate={updatePosition} />
        <div className="workflow-clip-options" aria-label="Suggested clips">{report.profile.clips.map(candidate => <button key={candidate.start}
          aria-pressed={candidate.start === clip?.start && candidate.end === clip?.end} onClick={() => {
          setClip(candidate);
          player.current?.pause();
          seek(candidate.start);
        }}>{timestamp(candidate.start)}–{timestamp(candidate.end)}</button>)}</div>
        {clip && <div>
          <label>Start · {timestamp(clip.start)}<input type="range" min={0} max={clip.end - 0.5} step="any" value={clip.start} onChange={event => {
            const time = Number(event.target.value);
            setClip({...clip, start: time});
            player.current?.pause();
            seek(time);
          }} /></label>
          <label>End · {timestamp(clip.end)}<input type="range" min={clip.start + 0.5} max={duration} step="any" value={clip.end} onChange={event => {
            setClip({...clip, end: Number(event.target.value)});
            player.current?.pause();
            stopAt.current = null;
          }} /></label>
          <button onClick={playClip}>Play selected clip</button>
          <button type="button" disabled={exporting} onClick={downloadClip}>{exporting ? 'Preparing WAV…' : 'Download selected clip (WAV)'}</button>
        </div>}
        <h3>Track profile</h3>
        <dl>
          {corrections?.style && <><dt>Confirmed style</dt><dd>{corrections.style}</dd></>}
          {localModel ? <><dt>Styles suggested by Discogs‑EffNet</dt><dd><pre style={{whiteSpace: 'pre-wrap'}}>{discogs || '—'}</pre></dd></> : <>
          <dt>Suggested genre</dt><dd>{tags?.genre ?? '—'}</dd>
          <dt>Suggested subgenre</dt><dd>{tags?.style ?? '—'}</dd>
          {tags?.candidates?.length ? <><dt>Other style candidates</dt><dd>{tags.candidates.map(item => <div key={item.label}>{item.label} · top result in {item.votes}/{item.excerpts} excerpts</div>)}<small>Model suggestions, not calibrated probabilities. Confirm the genre before sending demos.</small></dd></> : null}
          <dt>Suggested mood</dt><dd>{tags?.mood ?? '—'}</dd>
          <dt>Audio comparison to artists</dt><dd>Not yet supported</dd></>}
        </dl>
        {!localModel && !busy && <button type="button" onClick={()=>void run(true)}>{tags ? 'Recheck genre only' : 'Run genre analysis'}</button>}
        <details>
          <summary>Analysis details</summary>
          <dl>
            <dt>Duration</dt><dd>{timestamp(duration)}</dd>
            <dt>Beat correlation</dt><dd>{Math.round(report.confidence * 100)}%</dd>
            <dt>Average and peak levels</dt><dd>{report.rmsDb.toFixed(1)} / {report.peakDb.toFixed(1)} dBFS</dd>
            <dt>Level variation</dt><dd>{report.dynamicRange.toFixed(1)} dB</dd>
            <dt>Approximate frequency balance</dt><dd>{['Low', 'Mid', 'High'].map((name, i) => <div key={name}>{name} · {report.bands[i].toFixed(0)}%</div>)}</dd>
            <dt>Audio file</dt><dd>{report.sampleRate} Hz · {report.channels} channels</dd>
          </dl>
        </details>
      </div>}
    </div>
  );
}

function savedAudio(mode: 'readonly' | 'readwrite', file?: File | null): Promise<File | null> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('artuper-local-audio', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('files');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction('files', mode);
      const files = transaction.objectStore('files');
      if (mode === 'readonly') {
        const request = files.get('last');
        transaction.oncomplete = () => {
          db.close();
          resolve(request.result instanceof File ? request.result : null);
        };
      } else {
        if (file) files.put(file, 'last');
        else files.delete('last');
        transaction.oncomplete = () => {
          db.close();
          resolve(null);
        };
      }
      transaction.onabort = () => {
        db.close();
        reject(transaction.error);
      };
    };
  });
}

function RememberAudio({track, allowRemember}: {track: File | null; allowRemember: boolean}) {
  const [saved, setSaved] = useState<File | null>(null);
  const [busy, setBusy] = useState(true);
  const [status, setStatus] = useState('');
  React.useEffect(() => {
    let active = true;
    savedAudio('readonly').then(file => {
      if (!active || !file) return;
      setSaved(file);
    }).catch(() => {
      if (active) setStatus('Could not restore the remembered audio file.');
    }).finally(() => {
      if (active) setBusy(false);
    });
    return () => { active = false; };
  }, []);

  async function save(file: File | null) {
    setBusy(true);
    try {
      await savedAudio('readwrite', file);
      setSaved(file);
      setStatus(file ? 'Audio file remembered in this browser.' : 'Remembered audio file removed.');
    } catch {
      setStatus('Could not update browser storage.');
    } finally {
      setBusy(false);
    }
  }

  return <>
    {allowRemember && track && track !== saved && <button type="button" disabled={busy} onClick={() => void save(track)}>Remember this audio file</button>}
    {saved && <button type="button" disabled={busy} onClick={() => void save(null)}>Remove remembered copy</button>}
    {status && <small role="status">{status}</small>}
  </>;
}

const restoreRememberedAudio = () => savedAudio('readonly');

function App() {
  const {workspace, projects, dirty, busy, status, updateSettings, setTitle, selectTrack, save, open, startNew} = useReleaseWorkspace(restoreRememberedAudio);
  const {file: track, project, title, settings, revision} = workspace;
  const {artist, budget, channel, clip: selectedClip, draft, releaseDate, campaign, direction} = settings;
  const analysis = settings.analysis ?? null;
  const [profile, setProfile] = useState<{revision: number; value: TrackCorrections | null} | null>(null);
  const [videoPlan, setVideoPlan] = useState<{revision: number; value: CreativeSelection} | null>(null);
  const [requestedStep, setRequestedStep] = useState(() => stepFromHash(location.hash));
  const [demoMode,setDemoMode]=useState(location.hash==='#demo-pack');
  const [guestCategory, setGuestCategory] = useState<OutreachKind>('Label');
  const [showProfileEditor, setShowProfileEditor] = useState(location.hash === '#confirmed-track-profile');
  const step = track || requestedStep === 'outreach' ? requestedStep : 'project';
  const path = journeyPath(direction, step);
  const corrections = profile?.revision === revision ? profile.value : null;
  const creative = videoPlan?.revision === revision ? videoPlan.value : null;
  const onProfile = React.useCallback((value: TrackCorrections | null) => setProfile({revision, value}), [revision]);
  const onSelection = React.useCallback((clip: Clip | null) => updateSettings({clip}), [updateSettings]);
  const onAnalysis = React.useCallback((report: AudioReport | null) => updateSettings({analysis: report}), [updateSettings]);
  const campaignBudget = Number(budget);
  const canDraft = Boolean(track && artist.trim() && budget !== '' && Number.isFinite(campaignBudget) && campaignBudget >= 0 && campaignBudget <= 100000);
  const tempo = corrections?.bpm ?? analysis?.bpm;
  const researchStyle=labelResearchStyle(corrections?.style,analysis?.detectedStyle,analysis?.musicTags?.candidates);
  const clipTime = selectedClip ? timestamp(selectedClip.start) + '–' + timestamp(selectedClip.end) : '';

  React.useEffect(() => {
    function restoreStep() {
      const hash = location.hash;
      setDemoMode(hash==='#demo-pack');
      if (hash === '#confirmed-track-profile') setShowProfileEditor(true);
      setRequestedStep(stepFromHash(hash));
    }
    window.addEventListener('hashchange', restoreStep);
    window.addEventListener('popstate', restoreStep);
    return () => {
      window.removeEventListener('hashchange', restoreStep);
      window.removeEventListener('popstate', restoreStep);
    };
  }, []);

  function go(destination: JourneyStep) {
    if (busy || (destination !== 'project' && destination !== 'outreach' && !track)) return;
    const hash = hashForStep(destination);
    if (location.hash !== hash) history.pushState(null, '', hash);
    setRequestedStep(destination);
    setDemoMode(false);
  }

  function loadCreative(selection: CreativeSelection) {
    setVideoPlan({revision, value: selection});
    go('video');
  }

  function showEditor() {
    setShowProfileEditor(true);
    go('track');
  }

  const trackSummary = (clipTime || tempo || researchStyle) && <dl className="workflow-summary">
    {researchStyle && <div className="workflow-stat"><dt>{corrections?.style?'Confirmed style':'Tentative style'}</dt><dd>{researchStyle}</dd></div>}
    {tempo && <div className="workflow-stat"><dt>Tempo</dt><dd>{tempo} BPM</dd></div>}
    {clipTime && <div className="workflow-stat"><dt>Clip</dt><dd>{clipTime}</dd></div>}
  </dl>;

  return <><div hidden={demoMode}><ReleaseJourney step={step} path={path} hasTrack={track !== null} hasClip={selectedClip !== null}
    busy={busy} title={title} completed={{project: project !== null, track: selectedClip !== null, direction: Boolean(direction), campaign: draft && canDraft}}
    onStep={go} demoAction={<button type="button" className="workspace-button-secondary" onClick={()=>{history.pushState(null,'','#demo-pack');setDemoMode(true);window.scrollTo(0,0)}}>Demo Pack (3 tracks)</button>} saveAction={track && step !== 'project' && <>
      <button type="button" className="workspace-button-secondary" disabled={!dirty || busy} onClick={() => void save()}>{dirty ? 'Save release' : 'Release saved'}</button>
      {status && <small role="status">{status}</small>}
    </>}>
    <div className="workflow-page" hidden={step !== 'project'}>
      <section className="studio-item-card"><h2>Pitch three tracks together</h2><p>Analyse a three-track playlist and find shared label and DJ matches.</p><button className="workspace-button-primary" onClick={()=>{history.pushState(null,'','#demo-pack');setDemoMode(true);window.scrollTo(0,0)}}>Open Demo Pack</button></section>
      <FirstReleaseGuide hasTrack={track !== null} onNavigate={go}/>
      <ReleaseCommandCenter hasTrack={track !== null} artist={artist} title={title} hasAnalysis={analysis !== null}/>
      <section aria-label="Audio file and artist">
        <h2>Audio file and artist</h2>
        <label>Artist<input value={artist} onChange={event => updateSettings({artist: event.target.value})} placeholder="Artist name"/></label>
        {project ? <p>This project already has an audio file. Start a new project for another track.</p>
          : <label>Track (WAV or MP3)<input key={revision} type="file" accept="audio/*,.wav,.mp3,.flac" disabled={busy}
            onChange={event => {
              setRequestedStep('project');
              if (location.hash !== hashForStep('project')) history.replaceState(null, '', hashForStep('project'));
              selectTrack(event.target.files?.[0] ?? null);
            }}/></label>}
        {track && <p><strong>{track.name}</strong> · {(track.size / 1048576).toFixed(1)} MB</p>}
        <small>Your audio is processed on this device.</small>
        <details><summary>Remembered audio file</summary>
          <p>Save the release below to keep the audio together with your project settings.</p>
          <RememberAudio track={track} allowRemember={!project}/>
        </details>
      </section>
      <ReleaseProjectsPanel projects={projects} activeId={project?.id ?? null} name={title} setName={setTitle}
        releaseDate={releaseDate} setReleaseDate={value => updateSettings({releaseDate: value})}
        hasTrack={track !== null} dirty={dirty} busy={busy} status={status}
        onSave={() => void save()} onOpen={id => void open(id)} onNew={startNew}/>
      <ViralLab title={title} artist={artist} style=""/>
    </div>

    <div className="workflow-page" hidden={step !== 'track'}>
      {track && <>
        <AudioAnalysis key={'analysis-' + revision} file={track} onSelection={onSelection} onAnalysis={onAnalysis}
          initialReport={analysis} initialClip={selectedClip} corrections={corrections} active={step === 'track'}/>
        <details open={showProfileEditor} onToggle={event => setShowProfileEditor(event.currentTarget.open)}>
          <summary>Check or edit genre and BPM</summary>
          <TrackProfileEditor key={'profile-' + revision} file={track} onChange={onProfile} suggestedStyle={researchStyle} suggestedTempos={analysis?.tempoCandidates?.map(c=>c.bpm) ?? (analysis?.bpm ? [analysis.bpm] : [])}/>
        </details>
        <ViralLab title={title || track.name} artist={artist} style={corrections?.style ?? analysis?.detectedStyle ?? ''}/>
      </>}
    </div>

    <div className="workflow-page" hidden={step !== 'direction'}>
      {trackSummary}
      <PromotionDirection value={direction} onChange={value => updateSettings({direction: value})}/>
    </div>

    <div className="workflow-page" hidden={step !== 'outreach'}>
      {track && <>
        {!corrections?.style && <p>For more relevant suggestions, <button type="button" onClick={showEditor}>confirm the track’s genre</button>.</p>}
        <ReleaseOutreach key={'outreach-' + revision} file={track} artist={artist} style={corrections?.style} researchStyle={researchStyle} clip={selectedClip}/>
      </>}
      {!track && step === 'outreach' && <section className="release-outreach" aria-labelledby="outreach">
        <h2 id="outreach">Browse demo and promo contacts</h2>
        <p><button type="button" className="workspace-button-secondary" onClick={() => go('project')}>Open a release</button> to save contacts and prepare pitches.</p>
        <OutreachDiscovery kind={guestCategory} onKind={setGuestCategory} style="" ready={false} hasContact={() => false} onAdd={() => {}}/>
      </section>}
    </div>

    <div className="workflow-page" hidden={step !== 'campaign'}>
      <section aria-label="Ad settings">
        <h2>Where will your ad run?</h2>
        <label>Channel<select value={channel} onChange={event => updateSettings({channel: event.target.value as typeof channel})}>
          <option value="Meta">Instagram Reels / Stories (Meta)</option><option value="YouTube">YouTube Shorts</option>
        </select></label>
        <label>Total budget (PLN)<input type="number" min="0" max="100000" value={budget} onChange={event => updateSettings({budget: event.target.value})}/></label>
        <small>Set a budget of PLN 0 if you’re just preparing materials.</small>
        {track && !artist.trim() && <p>Before you continue, <button type="button" onClick={() => go('project')}>add the artist’s name to the project</button>.</p>}
        {!(draft && canDraft) && <div><button type="button" className="workspace-button-primary" disabled={!canDraft} onClick={() => updateSettings({draft: true})}>Build campaign plan</button></div>}
        {draft && canDraft && track && <>
          <CampaignPlan key={'campaign-' + revision} artist={artist.trim()} filename={track.name} channel={channel} budget={campaignBudget} clip={selectedClip}
            style={corrections?.style} bpm={tempo} bpmConfirmed={corrections?.bpm != null}
            settings={campaign} onSettingsChange={next => updateSettings({campaign: next})} onSelectCreative={loadCreative}/>
          {location.origin === 'http://127.0.0.1:8765' && <details><summary>Draft pitches and ads</summary>
            <CampaignPreview key={'pitch-' + revision} artist={artist.trim()} filename={track.name} channel={channel} clip={selectedClip} style={corrections?.style ?? ''}/>
          </details>}
        </>}
      </section>
    </div>

    <div className="workflow-page" hidden={step !== 'video'}>
      {track && <ViralLab title={title || track.name} artist={artist} style={corrections?.style ?? analysis?.detectedStyle ?? ''}/>} 
      {track && <VideoStudio key={'video-' + revision} file={track} artist={artist} selected={selectedClip}
        analysis={analysis} confirmedBpm={corrections?.bpm} creative={creative} active={step === 'video'}/>}
    </div>

    <div className="workflow-page" hidden={step !== 'review'}>
      {trackSummary}
      <dl className="workflow-review-rows">
        <div><dt>Release</dt><dd>{title || track?.name || 'Untitled'}</dd></div>
        <div><dt>Release date</dt><dd>{releaseDate ? <time dateTime={releaseDate}>{new Intl.DateTimeFormat('en-GB', {dateStyle: 'medium', timeZone: 'UTC'}).format(new Date(releaseDate + 'T12:00:00Z'))}</time> : 'TBD'}</dd></div>
        <div><dt>Project</dt><dd>{dirty ? 'Unsaved changes' : project ? 'Saved in this browser' : 'Not yet saved'}</dd></div>
        {path.includes('campaign') && <div><dt>Campaign plan</dt><dd>{draft && canDraft ? 'Draft ready' : 'To prepare'}</dd></div>}
      </dl>
      <div className="workspace-inline-actions">
        {path.includes('outreach') && <button type="button" onClick={() => go('outreach')}>Back to submission shortlist</button>}
        {path.includes('video') && <button type="button" onClick={() => go('video')}>Open Video Studio</button>}
      </div>
    </div>
  </ReleaseJourney></div><div hidden={!demoMode}><DemoPack active={demoMode} classify={classifyMusic} onBack={()=>{go('project');window.scrollTo(0,0)}}/></div></>;
}
createRoot(document.getElementById('root')!).render(<App/>);
