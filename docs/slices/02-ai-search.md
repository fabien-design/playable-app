# Slice 2: AI search and ranking

**Branch** `slice/2-ai-search` · **Read** docs/DATA.md (Search), ADR-0004

## Goal

Typing one sentence ("lit court open after 8 pm, wheelchair accessible, near work") turns it into filters (shown as chips), ranks the Venues for the active Player, and explains each result.

## Tasks

1. `src/ai/searchFilters.ts` (zod schema, unknown values dropped), `src/ai/gemini.ts` (client, prompt, 8 s timeout, one retry on 429, in-memory cache). Read the key from `process.env.EXPO_PUBLIC_GEMINI_API_KEY` (ADR-0006; Mistral at first).
2. `src/domain/queryParser.ts`: rule-based fallback with tests (the sentences from docs/DATA.md and the deck: "Lit tennis court, open after 7 pm, wheelchair accessible, near work", "pickup basketball in Cambridge after 18h", "wheelchair basketball for beginners").
3. `src/domain/ranking.ts` with tests: Unverified and No required pictograms always exclude; the profile re-ranks without excluding; a closed Venue is excluded when `openAfter` is set; reasons and warnings are filled.
4. `parseSearch(sentence)` in `src/data/`: Gemini first, fallback to rules; returns `{ filters, parser: "ai" | "offline" }`.
5. Map screen: the search bar submits; extracted chips appear (tap ✕ to remove one and re-rank); pins of matching Venues are numbered by rank, the others dimmed; a "Results" bottom sheet lists results (name, score, distance, required pictograms as small state pills, top 3 reasons, warnings). A small label says "Understood by AI" or "Understood offline". "near home / work" uses the active Player's places (if missing, a note says so and the map center is used). "in Cambridge" uses a built-in gazetteer of about 30 Boston-area neighborhoods.
6. Example sentences shown under the empty search bar (tap to run).

## Acceptance criteria

- [ ] With a key: the sentence above returns chips Basketball/Tennis · Lit · After 8 PM · Accessible route · Gate & entrance · Court surface · Near work, and results with reasons.
- [ ] Airplane mode: the same search still works with "Understood offline".
- [ ] As Maya (set needs temporarily in the DB until slice 6), the same search ranks differently from Alex.
- [ ] No result ever lists a required pictogram as Unverified.
- [ ] Parser and ranking tests pass.
