# Slice 1: Map, venue card, Venue sheet

**Branch** `slice/1-map-venue` · **Read** docs/PRODUCT.md (Map, Venue sheet), docs/DESIGN.md (Map, Pictogram), docs/DATA.md (Confidence, Opening hours)

## Goal

The Map tab shows every seeded Venue in a tilted 3D view. Tapping a pin opens the venue card; tapping the card opens the full Venue sheet with the 12 pictograms computed from the observations.

## Tasks

1. `src/domain/confidence.ts` (`computeStatus`, `venueConfidenceSummary`), `src/domain/hours.ts`, `src/domain/distance.ts`, with unit tests (port the cases: no observation → Unverified; recent player Yes → verified; osm-only Yes → estimated; one old osm Yes → Unverified; conflicting answers lower confidence; decay over time; hours parsing of `24/7`, weekly rules, sunrise-sunset, unknown).
2. Map screen: `MapView` (Google on Android with `customMapStyle` from `src/ui/mapStyle.ts`, Apple on iOS), camera pitch 50 with buildings, user location (ask permission with `expo-location`; if refused, center on downtown Boston). Custom `VenuePin` markers (sport icon, wheelchair badge when the active Player's needs are all Yes, selected = bigger orange).
3. Static chips row under a static search bar (the search itself comes in slice 2): Basketball, Accessible, Lit, Open now. They filter the pins locally for now.
4. Venue card in a bottom sheet: name, open pill, "Sport · fact · Free · 0.4 mi", 6 mini-pictograms (profile needs first), confidence line, **Directions** (opens `maps:` on iOS / `geo:` / Google Maps URL on Android with the destination), and the Join / Start a group button as a placeholder that navigates nowhere yet (wired in slice 3).
5. `app/venue/[id].tsx`: header illustration (a simple line drawing of the court on navy900, made with `react-native-svg`, which works in Expo Go; one drawing per `illustration` value), pills, facts row (HOURS, SURFACE, sport fact), Accessibility grid (4 columns) with StateLegend, tap a pictogram → small sheet with description, state, "Confirmed by players 3 days ago" or "Estimated from OpenStreetMap" or "No information yet", ConfidenceBar, buttons **I played here** and **Report a problem** (placeholders until slices 4 and 5).

## Acceptance criteria

- [ ] On Android the map has the custom light style and tilts in 3D; on iOS it shows Apple Maps tilted with 3D buildings downtown.
- [ ] Riverside Park Courts' sheet matches the mockup: route, entrance, surface, restroom, seating, lighting Yes; changing rooms, parking, quiet Partial; low-vision and deaf Unverified (dashed grey); adaptive equipment No.
- [ ] No Unverified pictogram is ever drawn green, and its label says "Not verified" to screen readers.
- [ ] Directions opens the native maps app.
- [ ] Domain tests pass.
