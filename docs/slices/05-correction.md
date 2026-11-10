# Slice 5: Report a problem (Correction)

**Branch** `slice/5-correction` · **Read** CONTEXT.md (Correction), docs/DATA.md (Confidence: Correction rules)

## Goal

From the Venue sheet, a Player reports that a fact is wrong or out of date; the fact's Confidence drops and the sheet shows it.

## Tasks

1. `app/correction/[venueId].tsx` modal, 3 reasons: **Wrong hours** (optional note), **Wrong accessibility info** (pick a pictogram, then the correct state Yes / Partly / No), **Out of date / Venue closed or gone** (optional note).
2. Repository: store the Correction and the matching observation(s) as described in docs/DATA.md. No Points.
3. Venue sheet: after a Correction, the pictogram or hours re-render with their new state; an "outdated" report shows a warning banner "Reported out of date by a player · 2 days ago".
4. Tests for the Correction → observation mapping.

## Acceptance criteria

- [ ] Reporting "Lighting: No" on a Venue where lighting was an estimated Yes turns it Unverified or No (depending on confidence), never leaves it showing a confident Yes.
- [ ] Wrong hours lowers the hours accuracy and shows "Hours may be wrong" on the sheet and in search warnings.
