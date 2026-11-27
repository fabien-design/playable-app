# CLAUDE.md: Playable

Playable is a mobile app (iOS + Android) for the *Terrains pour tous* project: a smart sports map for Massachusetts that tells a Player **where to play, who to play with, and whether the Venue is really accessible**, for every sport, adaptive sports included. This repo is a **demo prototype**: it runs fully on the phone with real Venues (demo accessibility statuses) and fictional Players and Groups.

## Read first, every session

1. `CONTEXT.md`: the glossary. Use its terms exactly, in code and in UI copy (Venue, Player, Group, Check-in, Targeted question, Correction, Event, Pictogram state, Confidence…). Never use the words listed under `_Avoid_`.
2. `docs/adr/`: decisions already taken. Don't reverse one without saying so and writing a new ADR.
3. `docs/PRODUCT.md`: what the app does, screen by screen.
4. `docs/DESIGN.md`: the look (tokens, components). Reference images are in `docs/design/`.
5. `docs/DATA.md`: database schema, seed data, and the domain rules (Confidence, ranking, Points).
6. The current slice spec in `docs/slices/`: work on **one slice at a time**.
7. `docs/HANDOFF.md` (current state and next steps), `docs/findings.log` (root causes found) and `docs/attempts.log` (what failed, don't retry it). Append to them when something is found or fails; decisions go in a new ADR (changes only by supersession).

## Stack

- **Expo** (latest SDK) + **Expo Router** (file-based routes) + **TypeScript** (strict). See ADR-0001.
- **Maps**: `react-native-maps`: Google Maps on Android, Apple Maps on iOS, tilted camera with 3D buildings. See ADR-0002.
- **Database**: SQLite on the device via `expo-sqlite` + **Drizzle ORM** (`drizzle-orm/expo-sqlite`, migrations with `drizzle-kit`, live queries with `useLiveQuery`). Public Venue catalog in **Supabase** (read-only, publishable key), cached in SQLite. No backend except the read-only Supabase catalog (ADR-0009). See ADR-0003.
- **AI search**: Google Gemini (`generateContent`) called from the app, with a rule-based parser as fallback. See ADR-0006 (it supersedes ADR-0004, Mistral).
- UI: React Native core components + `react-native-reanimated` + `react-native-gesture-handler` + `@gorhom/bottom-sheet`, icons from `@expo/vector-icons` (MaterialCommunityIcons), `expo-location`, `expo-linking` (Directions), `zod` (validating AI output).
- Tests: `jest-expo` + `@testing-library/react-native`, mandatory for everything in `src/domain/`.

Install native-ish packages with `npx expo install <pkg>` (it picks versions matching the SDK), never plain `npm install`.

## Hard rules

- **Expo Go compatible only.** Don't add a library that needs custom native code (no MapLibre, no `@rnmapbox/maps`, no Firebase native modules). If something truly needs it, stop and ask.
- **Never use a Google Maps Map ID** (`googleMapId`): it is billed. Style the Android map with the local JSON in `src/ui/mapStyle.ts` (`customMapStyle`), which is free.
- **No payment SDK, no card field.** Premium is a demo switch (ADR-0016).
- **Paid placement (Featured, Sponsored, Affiliate) is always labeled and never changes ranking or the Accessible badge** (ADR-0018).
- **"Unverified" is never shown or filtered as accessible.** A Yes that no Player confirmed recently is shown as estimated. Any code path that could display or rank an Unverified pictogram as accessible is a bug.
- **SUPABASE_SECRET_KEY never goes into the app**: no `EXPO_PUBLIC_` prefix, only scripts on the PC read it; the app only uses the publishable key.
- **No secrets in git.** The Gemini key lives in `.env` (`EXPO_PUBLIC_GEMINI_API_KEY`). `.env` is git-ignored; `.env.example` is committed.
- **Never send personal data to the AI.** Only the search sentence, and the voice recording when the Player taps the mic, for transcription only, never stored (ADR-0022).
- **US conventions in the UI**: English only, miles, 12-hour clock ("6:00 PM"), dates and "today" computed in `America/New_York`, whatever the phone's timezone.
- **Accessibility of the app itself**: every pictogram and state has an icon **and** a text label (never color alone); every touchable has an `accessibilityLabel`; touch targets ≥ 44 pt; support Dynamic Type (no fixed heights on text containers).
- **Demo data**: Players, Groups, charities and Sponsors are fictional; the 14 real Venues (ADR-0008) have demo-generated accessibility statuses, and 30 fictional Venues whose names end with "(demo)" are kept so every Pictogram state and Verified results can be shown. Never invent real organizations as partners.
- Screens never import from `src/db` directly: they go through `src/data/` (repositories and hooks). That's what will let a real backend replace SQLite later.

## Project layout (target)

```
app/                      Expo Router routes
  (tabs)/_layout.tsx      bottom tabs: Map · Groups · [+] Add (center button, opens source/new) · Give · Profile
  (tabs)/index.tsx        Map
  (tabs)/groups.tsx
  (tabs)/give.tsx
  (tabs)/profile.tsx
  venue/[id].tsx          Venue sheet
  checkin/[venueId].tsx   modal: Targeted questions
  correction/[venueId].tsx modal: Report a problem
  group/new.tsx           modal: Start a group
src/
  domain/                 pure TypeScript, no React, no DB: confidence, ranking, queryParser, hours, points, distance
  ai/                     gemini.ts (client), prompt.ts, searchFilters.ts (zod schema)
  db/                     schema.ts, client.ts, migrations/, seed/
  data/                   repositories + hooks used by screens
  ui/                     tokens.ts, mapStyle.ts, components/ (Pictogram, StatePill, Chip, Button, Card, ConfidenceBar, VenuePin…)
docs/                     product, design, data, ADRs, slices
```

## Commands

```bash
npm install
npx expo start             # QR code: scan with Expo Go (iPhone camera / Android Expo Go app)
npx expo start --android   # Android emulator from Android Studio
npm test                   # jest
npm run lint               # eslint (expo lint)
npm run typecheck          # tsc --noEmit
npx drizzle-kit generate   # after changing src/db/schema.ts
```

## Git workflow

- `main` must always run. One branch and one PR per slice: `slice/0-scaffold`, `slice/1-map-venue`, …
- Conventional commits (`feat:`, `fix:`, `chore:`, `test:`, `docs:`).
- Before opening a PR: `npm run typecheck && npm run lint && npm test` all pass, and the slice's acceptance criteria are checked on a real phone or emulator.
- The PR description lists the acceptance criteria with checkboxes, plus a screenshot of each new screen.
- If a slice reveals a new term or decision: update `CONTEXT.md` (glossary only) or add an ADR in the same PR.
