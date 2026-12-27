# Artuper — release intelligence and fan acquisition

## Product direction
Independent artists first: determine where each track belongs, research suitable labels and DJs, pursue a label release or plan independent distribution, then promote the release with authentic artist footage and build an owned audience. Live Builder for Ableton/Push is a separate application and is not part of Artuper.

## Current pilot (0.2 — analysis reliability update)
- Local project/audio storage and browser-side track analysis: tempo, key, loudness, dynamics, waveform, clip candidates.
- Browser CLAP genre inference runs in a dedicated local worker with pinned quantized model, download progress, timeout and independent genre/mood questions. Hierarchical electronic comparison retains crossover suggestions such as acid techno, hard trance and cinematic techno. Partial results survive later classification failures; artists can confirm several styles and correct tempo. No claim of calibrated acoustic similarity.
- Label, DJ and playlist directory. Direct and adjacent style matching ranked independently of submission availability; source links and manual research dates for the new techno-oriented records.
- Private label research import (Markdown, TSV, JSON) and JSON backup export. Files remain in the browser. Evidence, route and dates are not automatically verified on import.
- Track-specific outreach shortlist, review status, pitch drafts. No automatic demo submission or bulk mailing.
- Track analysis begins when the artist enters the analysis step; measurements remain available even if model loading fails. Recheck genre separately without rerunning all audio measurements. The browser selects up to three active, non-overlapping excerpts and reports progress. Restored reports with missing or partial tags auto-retry once on the track screen. Spectrogram generation is on demand to avoid a second large decode during inference.
- Tempo correlation identifies alternative half/double-tempo interpretations; the artist can explicitly confirm a candidate. Model style estimates are marked tentative and used for catalogue research, not presented as confirmed facts in drafted pitches.
- Export all filtered label research results as CSV (including matched catalogue tag, source, route, evidence and freshness). The adjacent-style toggle now excludes related and inferred adjacent matches when disabled.
- Automated tests cover synthetic onset-strength fixtures, silence, excerpt coverage, style matching and safe export. Real-song genre/tempo accuracy and browser model loading still require pilot validation.
- Existing video studio and campaign planning/drafts (no live ad credentials or spending).

## Next milestones
1. Validate track analysis on the artist's authorized test corpus against independent annotations. Test genre hierarchy, confusion among hard trance/techno/neo rave, tempo octave errors and repeatability. Measure before replacing CLAP; verify model/dependency licenses and hosting overhead before commercial release.
2. Build an extensible, evidence-based label knowledge base: recent releases, dates, styles, imprint, geography, official submission status, and multiple source links. Separate documented catalogue match, audio-match estimates and submission eligibility. Include related styles rather than restricting to a top-N. Coverage and data freshness should be visible; no claim of every label worldwide.
3. Research provider permissions: MusicBrainz public web service is free for non-commercial use only (https://musicbrainz.org/doc/MusicBrainz_API/FAQ), so do not integrate a commercial API without terms review and owner approval. Evaluate alternative licensed/API or open-data catalogue sources. No scraping behind login or access barriers.
4. Artist-provided videos: reusable vertical templates, typography, colour/brand and selected audio clips, not automatically generated video footage.
5. Fan acquisition: smartlinks, opt-in landing pages, consent, attribution, campaign drafts and controlled tests on Meta/Instagram and Google/YouTube. Paid launches require explicit budget approval. Optimize for qualified visits, returning listeners, follows and signups; avoid vanity-only metrics.
6. Pilot with KAZAYSKY before paid integrations or multi-artist accounts. SIGNAL 48 label/collective workflows can be considered later.

## Cost policy
No new paid API or subscription in the current release. Browser compute and local storage first. Verify all third-party terms before commercial distribution; evaluate paid services only when measurable limitations justify them, with explicit budget approval.

### Demo Pack
Open `#demo-pack` to prepare a three-track SoundCloud pitch. Each file is analysed sequentially on-device using the existing technical and optional local genre model, and the artist can confirm or correct style tags. The shortlist is the union of genre-tag matches, ranked by track coverage and direct tags, not by an acoustic similarity or acceptance probability. Imported private label leads remain research leads. The CSV includes all matching labels, DJs and non-editorial playlists with individual track matches, source URLs and verification dates where recorded. It does not imply live submission availability, and the private playlist is never uploaded, fetched or sent by Artuper. Audio and pack results are tab-local and not yet persisted upon reload.

### Outreach desk update — 2026-12-28
- Label Desk defaults to submission priority (reviewed contact, listed intake, research lead; previously sent and closed entries last). Prestige, catalogue metadata and acoustic feature ranking remain explicitly distinct. Skylab Music's published closure is blocked; Oneiros requires a short bio and at least two separate links. Six sourced label leads added; historical or uncertain intake remains research-only.
- DJ Desk shares the Label Desk campaign but uses one individually linked track for a pitch, suggested by style-tag fit. 43 curated DJ / radio leads total; public artist profiles, current tracklists and invited music-promo routes are separate evidence. Optional Tavily session key uses the existing Cloudflare adapter; free manual searches and custom leads also work. Results and editable drafts stay local, and contact identity, rights to share and finished-track readiness must be confirmed. No bot-generated DMs, promo emails or form submissions.
- Reply Center tracks manually confirmed label and DJ sends, independent sent snapshots, actual reply / interest / rejection / signing / support events, and one explicitly permitted follow-up after 21 days. It can open filtered Gmail searches or the Instagram inbox and export CSV or JSON. No automatic inbox access, cloud-sync or transmission of private demo URLs is built into the website. Legacy label status imports are identified as incomplete.
