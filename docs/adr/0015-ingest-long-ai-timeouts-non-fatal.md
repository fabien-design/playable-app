# The ingest script waits longer for Gemini, and one failure does not stop the run

Date: 2026-11-19 (Slice 9, after the failed real run). Status: proposed (box `ai-fix`, not built yet).

## Context

`src/ai/extract.ts` gives each Gemini call 8 s (`ATTEMPT_TIMEOUT_MS`) inside a 10 s budget (`BUDGET_MS`). That is right for the app, where a Player waits. A 12,000-character chunk on the free tier takes longer, so the real run logged `list failed https://outdoors.cometoboston.com/free-tennis-courst-in-boston: timeout`. Then one store error ended the whole run with exit 1.

## Decision

- `extractFromText` already accepts `deps.timeoutMs` and `deps.budgetMs`. `scripts/ingest.ts` (line ~550, today `{ apiKey: key }` only) passes about 60 s per call and a budget sized for all chunks. The app keeps 8 s / 10 s.
- A page or store failure is logged and the run goes on with the next page. The exit code reports failures at the end.

## Consequences

- A full run is slower but finishes. Free-tier pacing (≥ 4.5 s between calls, `--ai-limit`) is unchanged.
