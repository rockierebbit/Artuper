export default function ReleaseCommandCenter({hasTrack, artist, title, hasAnalysis}: {hasTrack: boolean; artist: string; title: string; hasAnalysis: boolean}) {
  const steps = [
    {name: 'Release setup', done: Boolean(hasTrack && artist.trim() && title.trim()), hint: 'Add the track and artist'},
    {name: 'Audio analysis', done: Boolean(hasAnalysis), hint: 'Confirm genre, BPM and key'},
    {name: 'Viral concepts', done: false, hint: 'Review short-form ideas'},
    {name: 'Campaign assets', done: false, hint: 'Prepare clips and ads'},
    {name: 'Label and playlist outreach', done: false, hint: 'Build the priority shortlist'},
  ];
  const next = steps.find(step => !step.done) ?? {name: 'Release review', hint: 'Everything is ready to review'};
  return <section className="release-command-center" aria-labelledby="command-center-title">
    <div><p className="eyebrow">Release Command Center</p><h2 id="command-center-title">{title || 'Untitled release'}</h2><p>{artist || 'Add an artist name'} · one guided workflow from track to release campaign.</p></div>
    <div className="command-next"><strong>Next action</strong><span>{next.name}</span><small>{next.hint}</small></div>
    <ol className="command-steps">{steps.map((step, index) => <li key={step.name} className={step.done ? 'is-done' : index === steps.findIndex(item => !item.done) ? 'is-next' : ''}><span>{step.done ? '✓' : index + 1}</span><div><strong>{step.name}</strong><small>{step.done ? 'Complete' : step.hint}</small></div></li>)}</ol>
  </section>;
}
