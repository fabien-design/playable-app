# Gemini replaces Mistral for AI search (demo only)

Supersedes ADR-0004. Mistral no longer offers a free plan, so AI search now calls Google's Gemini API (`generateContent`, model `gemini-3.1-flash-lite`, which has a free tier) straight from the phone, with the key in a local `.env` (`EXPO_PUBLIC_GEMINI_API_KEY`) sent in the `x-goog-api-key` header. Everything else from ADR-0004 stands: there is no backend (ADR-0003), the app only runs on the team's phones, and the rule-based parser takes over when the call fails, is rate-limited or there is no key, so the demo never depends on the network.

## Consequences

- Any key shipped in an app can be extracted. Before anyone outside the team installs the app, move the call behind a small server-side proxy and rotate the key.
- On the free tier Google may use requests to improve its products: never send personal data in the prompt. Only the search sentence is sent.
- Free-tier models get renamed or retired. `EXPO_PUBLIC_GEMINI_MODEL` overrides the default without a code change.
- The prompt (`src/ai/prompt.ts`) and the zod validation (`src/ai/searchFilters.ts`) are provider-neutral, so switching providers again only touches `src/ai/gemini.ts`.
- Free-tier models are often overloaded (HTTP 503). The client retries once on 429/500/502/503/504, then tries a second free model (`gemini-3-flash-preview`, overridable with `EXPO_PUBLIC_GEMINI_FALLBACK_MODEL`), all within a 10 s budget, before the offline parser answers.
