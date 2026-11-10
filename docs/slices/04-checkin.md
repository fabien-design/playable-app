# Slice 4: Check-in, Targeted questions, Points

**Branch** `slice/4-checkin` · **Read** docs/DATA.md (Targeted questions, Points, Confidence), CONTEXT.md (Check-in, Targeted question, Confirmation, Points)

## Goal

"I played here" checks the Player in, asks up to 3 one-tap questions on the least certain facts, updates the Venue's Confidence live and awards Points.

## Tasks

1. `pickQuestions` in `src/domain/confidence.ts` with tests (evening boost puts lighting first; low-judgeability fields like deaf aids are rarely asked; profile needs are boosted).
2. Check-in repository: 3-hour cooldown per Venue, +20 Points, stores asked fields; answering stores a `player` observation (except "Not sure"), +10 Points, each field once. All in transactions with the ledger.
3. `app/checkin/[venueId].tsx` modal: "You played at Riverside Park Courts", "Question 1 of 3 · about 10 seconds", pictogram icon + question, 2×2 answer buttons, progress; end screen "Thanks! +50 points", the ConfidenceBar animating up, and "You can now give $5 → Give" if the balance reaches 500.
4. Points badge in the header (or on the Profile tab icon) showing the balance.

## Acceptance criteria

- [ ] As Alex (460), one Check-in + 3 answers on Riverside Park Courts → 510 Points and the Give suggestion appears.
- [ ] Answering "Yes" on an Unverified pictogram does not make it Yes alone if confidence stays < 0.45; two agreeing answers from different Players do (seed or switch persona to test).
- [ ] A second Check-in at the same Venue within 3 hours is refused with a friendly message.
- [ ] "Not sure" gives no Points.
