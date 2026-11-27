# Voice stays on the device, and Group filters are free

Date: 2026-11-23 (Slice 10 follow-up). Status: accepted. Builds on ADR-0005, ADR-0006 and ADR-0017.

## Context

Players who cannot read a small screen easily, or cannot type, need to hear a Venue's accessibility and to speak a search. A recording of a voice is personal data, and speech-to-text libraries need native code, which Expo Go does not allow. Players also need to narrow Groups to the ones they can actually join.

## Decision

- **Read aloud** on the Venue sheet uses `expo-speech` on the device (Expo Go compatible). The spoken text follows ADR-0005: a verified Yes is said "yes", an estimated Yes is said "yes, estimated, not confirmed recently", Unverified is said "not verified". Nothing estimated or Unverified is ever spoken as accessible.
- **Voice search** is the phone keyboard's own dictation. The search bar shows the hint "Tap the mic on your keyboard to speak". No speech-to-text library is added, and no audio is sent to Gemini: only the search sentence goes to the AI (ADR-0006).
- **Group filters** (sport, distance, Adaptive only) are free for every Player. Finding people to play with is core (ADR-0017). **Saved filters** and an **alert for a new matching Group** are Premium, listed "after the demo".

## Consequences

- Voice input quality depends on the phone's keyboard, not on Playable.
- Read aloud needs no network and no key.
- Locking Group filters later needs a new ADR.
