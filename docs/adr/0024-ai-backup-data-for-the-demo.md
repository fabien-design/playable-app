# When Gemini fails, the demo uses backup data

Date: 2026-11-25. Status: accepted. Supersedes the last bullet of ADR-0022 ("If transcription fails, the Player sees a message"). Builds on ADR-0006 and ADR-0010. Decided by the project owner on 2026-11-25, a week before the presentation.

## Context

The app calls Gemini in four places: search (`aiParse`), reading a link or pasted text (`extractFromText`), reading a photo (`extractFromImage`) and voice transcription (`transcribeAudio`). On the free tier Gemini is often overloaded or rate-limited, and conference Wi-Fi is unreliable. A live demo must never stop on "AI could not read this source".

## Decision

- Search already falls back to the rule-based parser (ADR-0006): unchanged.
- Every other Gemini call goes through `withBackup` (`src/ai/backup.ts`). On any error, timeout or empty answer it returns a fixed, fictional backup answer and never throws.
  - **Photo**: `BACKUP_PHOTO_EXTRACTION`, what Gemini reads on the demo photo `assets/demo/riverside-park-sign.jpg` (Riverside Park Tennis Courts: hours Mon-Fri 6 AM-10 PM, Sat-Sun 7 AM-9 PM; accessible entrance, accessible restroom, paved path from parking, court lighting, benches with backrest). Quotes are copied from the sign.
  - **Link or pasted text**: `BACKUP_PAGE_EXTRACTION`, a fictional Venue. Also used when the page itself can't be fetched.
  - **Voice**: `BACKUP_VOICE_SENTENCE`, a search that finds the demo photo's kind of Venue. A refused microphone permission still shows the message.
- Each backup is logged in the AI log with outcome `backup` and the reason, so it is visible in the dev AI log, never silent for the developer.
- Backup facts go through the same save path as real AI facts, so they are AI-sourced and never shown as Verified ("Unverified is never shown as accessible" still holds).

## Consequences

- The Player is not told on screen that backup data was used. Acceptable for a demo prototype; a real product must remove the backups or label them.
- The photo backup is only correct for the demo photo. Any other photo, when Gemini fails, shows the Riverside Park answer.
