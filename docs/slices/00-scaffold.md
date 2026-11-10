# Slice 0: Scaffold, design system, database, seed

**Branch** `slice/0-scaffold` · **Read** CLAUDE.md, CONTEXT.md, docs/DESIGN.md, docs/DATA.md

## Goal

An Expo app that opens on a phone through Expo Go, with the 4 tabs, the design tokens and base components, and a seeded SQLite database.

## Tasks

1. The repo already holds the docs, so generate the app next to it and move it in: `npx create-expo-app@latest ../playable-tmp --template default` (TypeScript, Expo Router), copy its files into this repo root (keep our `CLAUDE.md`, `CONTEXT.md`, `docs/`), delete `../playable-tmp`, then remove the template demo screens (`npm run reset-project` if the template offers it). App name "Playable", slug `playable`, scheme `playable`, iOS bundle id / Android package `com.playable.demo`.
2. Install with `npx expo install`: `expo-sqlite`, `react-native-svg`, `react-native-maps`, `expo-location`, `expo-linking`, `react-native-reanimated`, `react-native-gesture-handler`, `@gorhom/bottom-sheet`, `@expo/vector-icons`. With npm: `drizzle-orm`, `zod`; dev: `drizzle-kit`, `babel-plugin-inline-import`, `jest-expo`, `@testing-library/react-native`. Configure Drizzle migrations for Expo (`drizzle.config.ts` with `driver: "expo"`, the inline-import Babel plugin for `.sql`, and `metro.config.js` resolving `sql`).
3. Scripts: `test`, `lint`, `typecheck`. `.env.example` with the AI key variable (now `EXPO_PUBLIC_GEMINI_API_KEY=`, ADR-0006). `.gitignore` includes `.env`.
4. `src/ui/tokens.ts` and components: Button, Chip, Pill, Card, Pictogram (+ corner badge, dashed Unverified), StateLegend, ConfidenceBar, AvatarStack, SegmentedControl, Banner. A hidden dev route `app/dev/components.tsx` shows every component in every state.
5. `src/domain/catalog.ts`: the 12 pictograms (key, label, description, question, answer options, judgeability, icon) and the sports (key, label, icon).
6. `src/db/schema.ts` with all tables from docs/DATA.md, the first migration, `src/db/client.ts`, and `src/db/seed/` with the full seed. The seed runs on first launch (migrations then seed if `players` is empty) and exposes `resetDemo()`.
7. Tabs: Map · Groups · Give · Profile with icons (`map-marker-radius`, `account-group`, `heart`, `account`), active color navy700. Each tab shows a placeholder title for now.
8. `src/data/`: repository functions + hooks skeleton (`useActivePlayer()` at least).

## Acceptance criteria

- [ ] `npx expo start` → scan the QR code with Expo Go on a phone (or `--android` on the emulator) → the app opens on the Map tab without errors.
- [ ] The dev components screen matches the tokens and looks like the mockups (pictograms in the 4 states, both sizes).
- [ ] After first launch the database contains the seed (a temporary debug text on Profile: "30 venues · 25 groups · Alex · 460 points").
- [ ] `npm run typecheck`, `npm run lint`, `npm test` pass (at least one test on `catalog.ts`: 12 unique keys).
