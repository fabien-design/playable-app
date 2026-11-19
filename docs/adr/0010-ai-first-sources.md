# AI reads every source first

Status: amended by ADR-0012 (disagreement gives Unverified, not a "Conflicting" state).

Amends ADR-0008 and ADR-0009. ADR-0008 proved AI ingestion on one AI page only, and ADR-0009 read urbnparks.com with a plain parser. To cover many Venues, AI becomes the core reader.

## Decision

- Gemini is the core reader of every source: list pages with many Venues, park pages, calendars and photos.
- Deterministic parsers (the urbnparks Basic Info block) only cross-check. Agreement counts as two sources (higher Confidence). Disagreement marks the fact Conflicting.
- Guards are unchanged: a fact needs a verbatim quote present in the source; accessibility is never inferred; personal data is removed before the AI call (public addresses are kept).
- Gemini free tier pacing: one call at a time, at least 4.5 seconds apart, `--ai-limit` pages per run (default 30), the rest waits for the next run. Pages are re-read after 2 days.
- The "one AI page" proof limit of ADR-0008 is lifted.

## Consequences

- Facts carry a `method`: `ai` or `parser`.
- A full catalog refresh takes several runs.
- The AI key stays in `.env`; no key value is ever written in docs or git.
