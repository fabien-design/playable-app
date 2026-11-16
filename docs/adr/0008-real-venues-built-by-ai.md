# Real Venues, built by AI from public pages

Status: amended by ADR-0010.

Venues are now real: name, address, location and sports come from official public pages listed in `scripts/sources.json`. Their accessibility statuses stay demo-generated and are labeled as demo in the app. An AI (Gemini) reads public pages into sourced facts (URL, quote, date); in this prototype that is proven on one page only, the other feeds are parsed without AI. Players, Groups and charities stay fictional.

AI observations (source `ai`) weigh 0.8 (one fresh AI fact reads "Yes (estimated)" and decays to Unverified after about 5 weeks) and never count as a Player confirmation, so nothing is accessible on AI alone (ADR-0005). This amends the seed of ADR-0003 and the fictional-data rule in CLAUDE.md.

## Consequences

- The seed builds Venues from `src/db/seed/ai/venues.json`, produced by `npm run ingest`.
- Each AI fact is shown with its Source: URL, quote, date.
- Demo statuses must be labeled as demo wherever shown, so nobody mistakes them for real accessibility data.
- Never invent real organizations as partners: Sponsors and charities stay fictional.

## Note: fictional Venues kept

The seed also keeps 30 fictional Venues (`src/db/seed/demoVenues.ts`), each named with a " (demo)" suffix, next to the 14 real ones, so every Pictogram state and Verified results can be shown. Groups stay at real Venues.
