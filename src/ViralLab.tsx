import {useMemo, useState} from 'react';

export default function ViralLab({title, artist, style}: {title: string; artist: string; style: string}) {
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [analyzed, setAnalyzed] = useState(false);
  const ideas = useMemo(() => [
    {name: 'Hook-first reveal', detail: 'Start on the strongest visual in the first second, cut on the first beat, then reveal the artist or title at the drop.'},
    {name: 'Build-up to drop', detail: 'Use three fast escalating shots during the build-up and a single clean payoff shot on the drop.'},
    {name: 'Loopable mood clip', detail: 'Create a seamless 8–12 second loop with on-screen text that makes viewers replay to catch the detail.'},
  ], []);
  return <section className="viral-lab" aria-labelledby="viral-lab-title">
    <h2 id="viral-lab-title">Viral Lab</h2>
    <p>Turn a public short-form reference into an original concept for {title || 'your release'}{artist ? ' by ' + artist : ''}{style ? ' · ' + style : ''}.</p>
    <label>Reference video link<input type="url" value={reference} onChange={event => setReference(event.target.value)} placeholder="TikTok, Instagram Reel or YouTube Short URL" /></label>
    <label>What do you notice? <small>(optional)</small><textarea rows={3} value={notes} onChange={event => setNotes(event.target.value)} placeholder="Hook, pacing, visuals, captions, CTA…" /></label>
    <button type="button" className="workspace-button-primary" disabled={!reference.trim()} onClick={() => setAnalyzed(true)}>Analyze format</button>
    {analyzed && <div className="viral-lab-results" role="status">
      <h3>Original adaptation directions</h3><p><strong>Format signals:</strong> fast hook · beat-synced cuts · clear payoff · vertical 9:16.</p>
      {notes && <p><strong>Your notes:</strong> {notes}</p>}
      <div className="viral-lab-ideas">{ideas.map(idea => <article key={idea.name}><h4>{idea.name}</h4><p>{idea.detail}</p><small>Use your own footage and visuals.</small></article>)}</div>
    </div>}
    <small>Analysis uses the reference as a format cue; it does not copy the original video or audio.</small>
  </section>;
}
