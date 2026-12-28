# Contextual catalogue retrieval (experimental)

Artuper's research-only search is independent of genre tag filters. It can expose relevant catalogue leads that are missing from existing directories. It does not assert that a record company accepts demos, or that a recording will be signed. No audio is downloaded or uploaded; the existing local CLAP profiles are reused.

1. Decode unit-normalised, version-matched CLAP vectors from each measured recording's track windows. Reject incompatible profiles and the query's exact window fingerprints.
2. Average each recording's windows and then average the resulting vectors across the reference pool (one weight per recording). Subtract this reference-only background vector and normalise the residuals.
3. Compare track windows in both directions using continuous cosine and the closest section, averaging the directional means.
4. Aggregate recording matches within connected artist credit groups, including credited remixers. Use the best two independent group averages, never a single cherry-picked recording. Display single-group catalogues without a rank.
5. Display optional original CLAP rankings and rank-sum agreement; both use the same eligible catalogue pool. These are exploratory alternatives; neither replaces the existing bulk credit gate.
6. Default to source-linked releases from the last 730 days, with an explicit historical view. Display reference gaps (target: 5 recent releases across 3 independent credit groups). A link recorded in a file tag is not proof of verification or a demo intake route.

The local worker compares the strategies on the same held-out queries: all connected credit groups are excluded, then a second test allows only earlier release dates. Each test requires at least two independent artists in the correct remaining catalogue and at least three eligible catalogues. Rank-sum agreement is not a new audio model. These tests are small-catalogue development diagnostics, not acceptance-rate estimates or independent external validation. Collect new authorized, diverse release examples before promoting any engine into automated credit planning.
