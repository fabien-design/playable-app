# Design: Playable

Reference mockups: `docs/design/mockup-map-venue.png` and `docs/design/mockup-map-venue-groups.png`. Match them closely. The colors below were sampled from the mockups, then adjusted for text contrast (WCAG AA ≥ 4.5:1 for text).

## Personality

Calm, trustworthy, sporty. Navy blue and white, a lot of white space, soft rounded cards, small colored states. No gradients except the dark navy behind the Venue sheet header.

## Tokens (`src/ui/tokens.ts`)

```ts
export const colors = {
  navy900: "#0B2A45",   // Venue sheet header background
  navy700: "#1E5C8D",   // primary buttons, active chips, pins, active tab
  navy100: "#E4EDF5",   // light pills ("Basketball", "Free", "Public")
  ink:     "#1C2432",   // titles and body text
  inkMuted:"#5B6878",   // secondary text ("Basketball · 2 hoops · 0.4 mi")
  line:    "#E3E8EE",   // separators, card borders
  surface: "#FFFFFF",   // cards
  canvas:  "#F3F7FA",   // screen background
  water:   "#B9D8ED",   // map water (Android map style)
  park:    "#DCEBDD",   // map parks

  // State colors: `x` for icons and borders, `xText` for any text on `xBg` (all ≥ 4.5:1)
  yes:     "#2F7A4D", yesText: "#2F7A4D",        yesBg:     "#E4F1E8",   // green
  partial: "#C96A1B", partialText: "#9A4E12",    partialBg: "#FBEBDD",   // orange
  no:      "#A54536", noText: "#A54536",          noBg:      "#F6E1DD",   // red
  unverified: "#8A96A3", unverifiedText: "#5F6B78", unverifiedBg: "#EEF1F4", // grey, dashed border

  accent:  "#D37325",   // selected / top pin
  points:  "#B7791F",   // points star
};

export const radius = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const shadow = { card: { shadowColor: "#0B2A45", shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3 } };
```

## Typography

System font (SF Pro on iOS, Roboto on Android), so nothing to load. Scale: Title 28/34 bold (screen titles "Groups"), H1 24/30 bold (Venue name), H2 18/24 semibold (section "Accessibility", card titles), Body 16/22 regular, Small 14/20, Caption 12/16 (pictogram labels, uppercase facts labels "HOURS" with 0.5 letter spacing). Respect Dynamic Type.

## Components (`src/ui/components/`)

- **Button**: `primary` (navy700 fill, white text, radius pill, height 48), `secondary` (white, 1.5 px navy700 border, navy text), `muted` (Waitlist: grey-blue fill `#BAC8D3`, navy900 text). Icon optional on the left (Directions arrow).
- **Chip**: pill, height 36, white with shadow when off, navy700 with white text when on, leading icon (sport, wheelchair, bulb, clock).
- **Pill**: small static tag. Variants: `info` (navy100 + navy text), `open` (yesBg + yes text, "Open · till 10 PM"), `level` (partialBg + partialText, "Level 2"), `beginner` (yesBg).
- **Pictogram**: 48 pt circle, 2 px border and icon in the state color, light fill of the state bg; a 16 pt corner badge (✓ check, ◐ half, ✕, ?). Unverified = grey dashed border. An estimated Yes (no recent Player Confirmation) = green dashed border, labelled "Yes (estimated)". Label below in Caption, max 2 lines. Size variants: `lg` (Venue sheet grid, 4 per row), `sm` (36 pt, on the venue card, no label).
- **StateLegend**: "● Yes ● Partial ● No ● Unverified" in Caption with colored dots and words.
- **ConfidenceBar**: 5 rounded segments (filled = yes color), followed by "Confirmed 3 days ago by 4 players". 0 confirmations: "Not confirmed yet".
- **VenuePin**: 40 pt navy circle with a white sport icon and a white ring; optional 18 pt green wheelchair badge top-right; `selected` = 56 pt, accent orange.
- **Card**: white, radius lg, padding lg, shadow card.
- **AvatarStack**: up to 3 overlapping 28 pt circles with initials, colored navy / orange / green.
- **SegmentedControl**: Today · This week · Adaptive, white selected segment on `#E9EEF3` track.
- **Banner**: shield icon + caption on navy100 ("Public venues only · report any behavior · code of conduct").
- **BottomSheet** (Venue card): handle bar, radius xl top corners.

## Icons

MaterialCommunityIcons via `@expo/vector-icons`. Proposed mapping (check each name exists in the installed version):

| Pictogram (glossary) | Label in UI | Icon |
| --- | --- | --- |
| path | Accessible route | `road-variant` |
| entrance | Gate & entrance | `door-open` |
| surface | Court surface | `layers-triple` |
| toilets | Accessible restroom | `human-male-female` |
| changing_rooms | Changing rooms | `shower-head` |
| parking | Accessible parking | `alpha-p-box` |
| seating | Seating space | `seat` |
| lighting | Lighting | `lightbulb-on-outline` |
| low_vision | Low-vision aids | `human-white-cane` |
| deaf_hoh | Deaf & hard of hearing | `ear-hearing-off` |
| sensory | Quiet & sensory | `volume-off` |
| adapted_equipment | Adaptive equipment | `wheelchair-accessibility` |

Sports: basketball `basketball`, tennis `tennis`, pickleball `table-tennis`, soccer `soccer`, volleyball `volleyball`, running `run`, swimming `swim`, skateboarding `skateboard`, fitness `dumbbell`, wheelchair basketball `wheelchair-accessibility`, boccia `circle-multiple`.

## Map

- `react-native-maps` with `PROVIDER_GOOGLE` on Android and the default (Apple Maps) on iOS.
- Initial camera: center on the Player, or downtown Boston (42.3601, -71.0589) when location is refused or the Player is more than 40 mi away (e.g. the emulator default in California); distances are then measured from downtown Boston too, `pitch: 50`, `heading: 0`, zoom 15 (Google) / altitude 1200 m (Apple). `showsBuildings`, `showsUserLocation`, `pitchEnabled`, `rotateEnabled`.
- Android: `customMapStyle` from `src/ui/mapStyle.ts`: light grey-blue land `#E9EEF3`, white roads, water `#B9D8ED`, parks `#DCEBDD`, POI labels hidden, transit hidden. Never a Map ID (ADR-0002).
- Animate to a pin on tap (`animateCamera`, keep the pitch).

## Copy rules

- Glossary words only: "Join", "Waitlist", "Going", "I played here", "Report a problem" (the button) creates a Correction.
- Times: "6:00 PM", "Today · 6:00 PM", "Sat · 10:00 AM", "Tomorrow · 7:00 PM". Distances: "0.4 mi" (one decimal under 10 mi).
- Never say "accessible" for a Venue unless the required pictograms are Yes. Estimated: "Yes (estimated)".
