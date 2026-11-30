# App name: Sport Near Me

Date: 2026-11-30. Status: accepted. Builds on ADR-0027 (Android APK with EAS).

## Decision

- The app shown to people is called **Sport Near Me**: home screen name (`app.json` `name`), permission prompts, About, share messages, affiliate disclosures and the geocoder User-Agent.
- Technical identifiers stay `playable`: `slug`, `scheme` (`playable://`), Android package and iOS bundle `com.playable.demo`, repo and folder names.

## Consequences

- The EAS project (linked by slug) and installed APKs keep working: a new APK installs over the old one instead of adding a second app.
- Docs may still say "Playable" for the codebase; UI copy must say "Sport Near Me".
