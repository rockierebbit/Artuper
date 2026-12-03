# Cost-first engineering policy

Owner requirement: minimize costs while maintaining functionality. Upgrade only when cheaper options fail to meet measured requirements.

- Prefer open-source libraries, free tiers, and portable components. Verify licenses, quotas, commercial-use terms and current pricing before adoption.
- Prototype target: PLN 0–45/month excluding domain and advertising; this is a planning target, not a verified quote or guaranteed operating cost.
- Prefer deterministic local audio analysis (librosa/Essentia subject to license review), FFmpeg-based video rendering, and rule-based recommendations before paid AI calls.
- Use paid AI selectively, cache results, enforce per-user quotas and track unit economics.
- Avoid always-on compute where batch jobs suffice. Evaluate hosting free tiers and their restrictions before committing.
- Keep provider integrations replaceable; avoid unnecessary subscriptions and vendor lock-in.
- Before any paid upgrade, document the blocker, cheaper alternatives, expected monthly cost and measurable benefit; obtain owner approval before incurring charges.
- Advertising budgets are separate and require explicit approval. Never launch paid campaigns automatically without approved limits.
- Do not compromise security, privacy, licensing compliance or data integrity to reduce costs.
