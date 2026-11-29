# Handoff: where the project stands (2026-11-19)

Read this after CLAUDE.md. Decisions are in `docs/adr/` (0001 to 0015), root causes in `docs/findings.log`, failed tries in `docs/attempts.log`. Update all three when something is decided, found or fails.

## Done

| Slice | What | Where |
| --- | --- | --- |
| 0 to 6 | Scaffold, map + Venue sheet, AI search, Groups/Events, Check-in, Correction, Give/Profile | merged on `main` (PRs #1 to #8) |
| 7 | Real Venues built by AI (ADR-0008), Add from a source (link/text/photo), evidence on the Venue sheet, address kept, pin preview + Move pin, 30 "(demo)" Venues back (ADR-0011) | PR #9, branch `tg-slice8` (open, user merges) |
| 8 | Supabase Venue catalog (ADR-0009): tables `catalog_venues/facts/pages`, read-only RLS, `npm run ingest` crawls urbnparks basketball parks, 2-day rule, app syncs at startup (`[CATALOG]` log), `npm run catalog:check` | PR #9 too |
| 9 (in progress) | AI reads any source (ADR-0010, 0012): Gemini reads list pages and urbnparks, parser only cross-checks, "+" lists every Venue found with include switches, `--page <url>`, `--ai-limit` (default 30), ≥ 4.5 s between calls | branch `tg-slice9` (worktree `.graph/worktrees/_integration`), boxes done: docs, cross-check, app-multi, ai-list, ingest-ai, gate-ai |

## Slice 9: what is left

1. **Box `ai-fix`** (proposed to the user, waiting for "validated"):
   - migration `supabase/migrations/<ts>_fact_method_key.sql`: unique key becomes `(venue_id, field, source_url, method)` (ADR-0014). 👤 The user pastes it into the Supabase SQL editor.
   - `scripts/catalog/store.ts` `addFacts`: never lose rows on a failed insert.
   - `scripts/ingest.ts` (~line 550): pass `timeoutMs` ~60000 and a bigger `budgetMs` to `extractFromText` (ADR-0015).
   - per-page and store failures logged, run continues.
2. **Box `ai-run`** again, in worktree `.graph/worktrees/ai-run` (branch `tg-slice9-ai-run`): copy `.env` in, run `npm run ingest -- --max-age-days 0`, `npm run catalog:check`, `npx jest scripts/__tests__/aiRun.test.ts` (locked: ≥ 40 Venues, ≥ 15 with an AI fact from cometoboston/urbnparks, all in the Boston box with an address, no AI "yes" except lighting, 14 original ids kept, boston-common has a lighting fact). **Delete the `.env` copy afterwards.**
3. `gate-final`: `npm test`, typecheck, lint, `npx tsx --test supabase/tests/schema.node.mts`, Android export.
4. Phone check by the user, then PR `tg-slice9` → `main` (after PR #9 is merged).

Slice 9 truth (outcome, scope, locked acceptance) is in `.graph/truth.md`; graph state in `.graph/state.json` (run = stopped, ai-run failed, area_failures ingestion 1). `.graph/` is git-excluded, local only.

## Next slices (agreed)

- **Slice 10, richer Corrections**: report several pictograms at once, change the surface type (not only Yes/Partial/No), change sports. Asked by the user after testing Cutillo Park.
- **Slice 11 (optional), planning agent.**

## Feedback round 1 (2026-11-27, branch `tg-slice12`, based on `tg-slice11`)

Filters drawer (Price aligned, scrolls, bottom padding), Groups search + level filter + Venue name opens the Map (`/?focus=<venueId>`), Group Notices and Organizer leaving (ADR-0025), Google Maps photos link + Player links + Move the pin on the Venue sheet (`venue_suggestions`, migration 0005), simulated ads (ADR-0026), new Premium screen and Profile teaser. More feedback rounds will follow: next round on `tg-slice13`.

## Known limits (tell the user, not bugs)

- When Gemini fails, link/text/photo/voice use fixed backup answers (ADR-0024, `src/ai/backup.ts`). Demo photo: `assets/demo/riverside-park-sign.jpg`.

- urbnparks neighborhood lists are not crawled.
- No surface column in Supabase.
- Supabase REST reads cap at 1000 rows.
- Address fallback can give odd labels ("East, Boston, MA").
- CLAUDE.md still says "No backend": the Venue catalog is in Supabase since ADR-0009; Players, Check-ins and Corrections stay on the phone.

## Environment and rules to remember

- Main folder `C:\Users\fabie\AndroidStudioProjects\Playable` is on `tg-slice7` with the user's uncommitted `app.json` (EAS projectId, owner, RECORD_AUDIO) and `metro.config.js`: leave them alone.
- `.env` holds `EXPO_PUBLIC_GEMINI_API_KEY`, `GEMINI_MODEL`, Supabase URL + publishable key, `SUPABASE_SECRET_KEY` (PC scripts only, never `EXPO_PUBLIC_`). Never print `.env`; count lines with `grep -c` only.
- Gemini free tier. Sub-agents: Sonnet low effort, Haiku for easy checks.
- No AI attribution in commits or PRs. Never run `git config`. The user merges to `main`.
- Workflow: task-graph skill v2 (ADR-0013). Skill file: `C:\Users\fabie\Downloads\fabien-graph-engineering-skill.fixed.md` (not yet installed globally).

## Android APK (2026-11-29, branch `chore/android-build`, ADR-0027)

- `eas.json` profile `preview` builds an installable APK: `eas build -p android --profile preview`. iOS coworkers keep using Expo Go.
- EAS project `b7dce204-…` under account `ericescen2` (linked in `app.json`).
- Build env vars live in EAS (`preview` environment), not in `.env`: Gemini, Supabase URL + publishable key, `GOOGLE_MAPS_ANDROID_API_KEY`. Never `SUPABASE_SECRET_KEY`.
