# Venue Fee: free, paid or not known

Date: 2026-11-23. Status: accepted. Builds on ADR-0005 and ADR-0021. Does not change ADR-0016 or ADR-0017.

## Context

Players want to tell free courts from paid ones. In Boston, city park courts are free, first come first served; organized or reserved use goes through a city permit, and paid courts are mostly private clubs, indoor facilities and some campus venues. The Access type (public, booking, members) mixed "booking" and "fee required" in one value.

## Decision

- Every Venue has a **Fee**: `free`, `paid` or `unknown`, stored in the `fee` column (migration 0004).
- Default from the Access type when no source says otherwise: public is free, members only is paid, booking is unknown. The Supabase catalog may carry an explicit `fee`.
- The Fee is shown with an icon and a text: "Free", "Paid" or "Fee not known" on the Venue sheet, in the Map list line, and as a "$" badge on the pin of a paid Venue.
- The Filters drawer has a **Price** row (Any price, Free, Paid), free for every Player. A Venue whose Fee is not known never passes the Free filter, the same way an Unverified pictogram never passes as accessible.
- The Fee is the Venue's own price. It has nothing to do with the app's Premium plan (ADR-0016), and it never changes ranking (ADR-0018).
- The center **+** in the bottom tab bar (Map · Groups · + · Give · Profile) replaces the floating + on the Map to add a Venue from a source.

## Consequences

- A Correction kind for a wrong Fee is not built yet; until then a Player reports it as "outdated".
- Fees for real Venues are defaults from their Access type until a source confirms them.
