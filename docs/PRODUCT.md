# Artuper — product specification

## Mission
AI-powered music marketing focused on acquiring real fans and building an owned, consent-based audience rather than maximizing empty views.

## MVP
1. Artist onboarding and track upload.
2. Audio analysis: tempo, mood and genre estimates, with confidence and artist confirmation.
3. Market recommendations based on available evidence; distinguish estimates from measured data.
4. Template-based promotional videos using artist-authorized assets.
5. Smartlinks and conversion measurement.
6. Meta and Google campaign drafts with explicit budget approval.
7. Reporting and optimization within approved limits.

## Proposed architecture
TypeScript frontend on Netlify, Supabase authentication and database, backend workers on Railway. Keep credentials server-side. No live ad spending without explicit approval. Provider API access and pricing must be verified before deployment.

## Pilot
KAZAYSKY. Measure meaningful engagement, qualified visits and fan acquisition rather than views alone.

## Later phases
Consent-based email CRM, landing pages, billing and multi-artist accounts.

## Implementation order
Foundation and onboarding; upload and analysis; smartlinks; creative generation; campaign integrations; pilot and optimization.

## Status
Specification only. No application, deployment or advertising integrations implemented yet.
