# "Accessible" on the map means Player-confirmed Yes

A pin's green wheelchair badge and the **Accessible** chip only count a Venue when every required Accessibility pictogram is Yes **and verified** (a Player or manager agreed within 180 days, see `docs/DATA.md`). An estimated Yes (only OpenStreetMap, city or demo data) does not count, and Unverified never does. The required pictograms are the active Player's Accessibility profile; with an empty profile they are accessible route, gate and entrance, and court surface (the same set the search uses for "wheelchair accessible").

We chose the strict reading because a badge is a claim the Player will travel on: a wrong "accessible" costs a wheelchair user a wasted trip, a missing badge only costs a tap to open the Venue sheet.

## Consequences

- `meetsNeeds()` in `src/domain/confidence.ts` is the single rule; the badge and the chip both use it.
- Fewer pins carry the badge than with "any Yes". Check-ins and Targeted questions are what add badges.
- Search ranking (slice 2) still keeps estimated Yes as a soft match with a warning, as DATA.md says; only the badge and the chip are strict.
