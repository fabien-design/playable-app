# Playable

Mobile prototype (iOS + Android) for **Terrains pour tous**: find where to play, who to play with, and whether the venue is really accessible. AI for Impact, LXP Boston, ESCEN.

This repo starts with docs only. Claude Code builds the app slice by slice.

## Start

1. Create the GitHub repo `playable-app`, push these files to `main`.
2. Install on Windows or Ubuntu: Node 20+ (LTS), Git, Android Studio (emulator), and the **Expo Go** app on your phone.
3. Open the folder in Claude Code and say:
   > Read CLAUDE.md, then implement docs/slices/00-scaffold.md on a new branch slice/0-scaffold and open a PR.
4. Review, merge, and continue with the next slice in `docs/slices/README.md`.

## Docs

- `CLAUDE.md`: rules and commands for Claude Code
- `CONTEXT.md`: glossary (the words the app and code must use)
- `docs/PRODUCT.md`: screens and behavior
- `docs/DESIGN.md` + `docs/design/`: look and mockups
- `docs/DATA.md`: database, seed, Confidence, search and ranking rules
- `docs/adr/`: decisions (Expo, native maps, on-device database, Gemini from the app)
- `docs/slices/`: the build plan, one PR each

## AI key

Copy `.env.example` to `.env` and add a free Gemini API key from https://aistudio.google.com/apikey. Without a key, search still works offline with the built-in parser.

## Real venues (AI ingestion)

`npm run ingest` needs `EXPO_PUBLIC_GEMINI_API_KEY` in `.env`. It reads `scripts/sources.json`, fills the Supabase catalog (when `SUPABASE_SECRET_KEY` is set; otherwise it runs offline on a local copy) and always exports `src/db/seed/ai/venues.json`, the offline copy bundled with the app.

## Supabase setup

1. Create a free project at https://supabase.com.
2. In the SQL editor, run `supabase/migrations/20261116000000_catalog.sql`.
3. Copy the URL, the publishable key and the secret key into `.env` (see `.env.example`). The secret key is for PC scripts only.

## Catalog ingestion

- `npm run ingest`: reads the sources, fills the Supabase catalog (needs `SUPABASE_SECRET_KEY`; offline on a local copy without it) and always exports `src/db/seed/ai/venues.json`.
- `npm run ingest -- --page <url>`: read only this page (repeatable).
- `npm run ingest -- --ai-limit N`: read at most N pages with the AI per run (default 30, paced at least 4.5 seconds apart); the rest waits for the next run.
- `--max-age-days N`: re-read pages older than N days (default 2).
- `--limit N`: read at most N pages.
- `npm run catalog:check`: checks the catalog content.
