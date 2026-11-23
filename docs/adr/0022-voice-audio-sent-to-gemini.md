# Voice search sends the recording to Gemini, on tap only

Date: 2026-11-23. Status: accepted. Supersedes the voice-search part of ADR-0020. Builds on ADR-0006. Decided by the project owner on 2026-11-23.

## Context

The project owner wants a mic button in the search bar, like the Gemini app. A speech-to-text library needs native code, which Expo Go does not allow. The keyboard's own dictation (ADR-0020) works but is not discoverable.

## Decision

- When the search field is empty, a **mic button replaces the wand**.
- Tapping it records audio on the phone with `expo-audio` (Expo Go compatible), only when the Player taps, never in the background. Tapping again stops.
- On stop, the recording is sent to Gemini `generateContent` with a fixed transcription prompt. Nothing else is sent: no GPS position, no Player data.
- The recording file is deleted from the phone right after. It is never stored or logged.
- The returned sentence fills the search field and goes through the normal search (ADR-0006).
- If transcription fails, the Player sees a message and can type instead.

## Consequences

- A voice recording is personal data. This is an exception to "only the search sentence goes to the AI" (ADR-0006), limited to explicit taps and to transcription.
- It needs the network and the Gemini key; the offline parser cannot transcribe.
- The Player sees a microphone permission prompt.
- The read-aloud and Group filter parts of ADR-0020 stand.
