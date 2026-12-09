export default function FirstReleaseGuide({hasTrack, onNavigate}: {hasTrack: boolean; onNavigate: (step: 'project'|'track'|'direction'|'video'|'outreach') => void}) {
  return <section className="first-release-guide" aria-labelledby="first-release-guide-title">
    <p className="eyebrow">Start here</p>
    <h2 id="first-release-guide-title">Your first release, one step at a time</h2>
    <p>You do not need to know music marketing. Artuper will explain what to do next and prepare the work for you.</p>
    <div className="first-release-guide-grid">
      <button type="button" onClick={() => onNavigate('project')}><span>1</span><div><h3>Tell us about the track</h3><p>Upload your WAV or MP3 and enter the artist name.</p></div></button>
      <button type="button" onClick={() => onNavigate('track')}><span>2</span><div><h3>Check the sound</h3><p>We estimate the genre, BPM, key, energy and best moments.</p></div></button>
      <button type="button" onClick={() => onNavigate('direction')}><span>3</span><div><h3>Choose your direction</h3><p>Decide whether you want a label, a self-release, or both.</p></div></button>
      <button type="button" onClick={() => onNavigate('video')}><span>4</span><div><h3>Prepare promotion</h3><p>Get short-video ideas, campaign assets and ready-to-use copy.</p></div></button>
      <button type="button" onClick={() => onNavigate('outreach')}><span>5</span><div><h3>Reach the right people</h3><p>Build a shortlist of labels, playlists and DJs with a clear next action.</p></div></button>
    </div>
    <p className="first-release-guide-next"><strong>{hasTrack ? 'Next: review your track analysis.' : 'Next: upload your first track above.'}</strong> You can always come back and change a decision.</p>
  </section>;
}
