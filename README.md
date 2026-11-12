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

`npm run ingest` needs `EXPO_PUBLIC_GEMINI_API_KEY` in `.env`. It reads `scripts/sources.json` and writes `src/db/seed/ai/venues.json`.
