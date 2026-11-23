# Product: Playable (prototype)

*Project name: Terrains pour tous. Course: AI for Impact, LXP Boston, ESCEN. November 2026.*

## The problem

Finding where to play, at what time, and whether the place is usable is a scavenger hunt across city websites, groups and Google Maps. It's worse for disabled people: 47% of disabled adults able to do aerobic activity do none, and missing information about accessible venues is one of the barriers (CDC). The ADA requires an accessible route to a court but says nothing about the playing surface, so a "compliant" court can still be unusable in a sports wheelchair. The information exists, but it is scattered, out of date and rarely detailed.

## The promise

One free app, four uses:

1. **Find**: a map and a one-sentence AI search for every sports Venue in Massachusetts, free or bookable.
2. **Check**: a sheet per Venue: hours, surface, lighting, and **12 Accessibility pictograms** with dated states.
3. **Play together**: Groups by Venue and time ("Pick-up basketball, today 6 PM"), beginners and adaptive sports welcome, plus Events found online by the AI.
4. **Improve, Waze-style**: after playing, one-tap Targeted questions correct the map for the next Player.

Without AI, this is a frozen directory that is soon wrong. The AI understands the request, personalizes the ranking, estimates the Confidence of every fact, picks the most useful question to ask, and (after this prototype) reads public web pages to find Events and keep hours up to date.

## Personas (demo Players)

- **Alex**, 22, student in Boston: "I want to play basketball tonight near campus. Where? With whom?" No Accessibility profile. Starts with 460 Points.
- **Maya**, sports wheelchair user: "Before I go, I want to know if the court works for my wheelchair." Accessibility profile: accessible route, gate and entrance, court surface, accessible restroom.

The demo starts as Alex. Profile has a switch Alex ↔ Maya: the same search re-ranks differently. This is the key pitch moment.

## Screens

Bottom tabs: **Map · Groups · + · Give · Profile**. The center **+** opens Add from a source (ADR-0023). See `docs/design/` for the reference mockups.

- Add from a source, Link tab: under the link field, a **Shared sources (N)** accordion lists the pages Playable already read (found by the team or shared by Players). Typing a link already in that list shows "This link was already shared: <name>. You can still read it again." Reading is never blocked.

### Map (home)

- Full-screen native map, tilted camera with 3D buildings, centered on the Player's location or downtown Boston (fallback).
- Search bar on top: "Ask: lit court open after 8 pm…" with a magic-wand button. Submitting runs the AI search (see `docs/DATA.md`, "Search"). When the field is empty, a mic button replaces the wand: tap to start recording ("Listening…"), tap again to stop. The recording is sent to Gemini for transcription only, then deleted; the transcript fills the field and runs the search (ADR-0022).
- **Filters** button: opens a drawer you slide down to close. On top, the 12 Accessibility pictograms can be chosen as filters, free for every Player (ADR-0021). A Venue passes only if every chosen pictogram is a Player-confirmed Yes (same rule as the Accessible badge); an estimated Yes or Unverified never passes. Then a **Price** row (Any price, Free, Paid), free for every Player; a Venue whose Fee is not known never passes Free (ADR-0023). Below, the Premium advanced filters (ADR-0017). **Save filters** is Premium, "after the demo".
- Filter chips under the bar: sport (Basketball…), **Accessible**, **Lit**, **Open now**, plus the chips the AI extracted from the sentence. Tapping a chip removes it and re-ranks.
- Home and Work pins (white chip, icon and text) when the Player set them in Profile.
- Pins: round, navy, with the sport icon. A small green wheelchair badge means the Player's required accessibility is Yes. A small "$" badge marks a paid Venue (ADR-0023). The selected or top result pin is larger and orange.
- **Venue card** (bottom sheet) on pin tap: name, "Open · till 10 PM" pill, "Basketball · 2 hoops · Free · 0.4 mi" (Free or Paid from the Fee; when the Fee is not known, the Access type), 6 mini-pictograms (the Player's profile items first, else the most important ones), "Confirmed 3 days ago by 4 players".
  - **Directions**: opens Apple Maps / Google Maps with the Venue as destination.
  - **Join · 6 PM pick-up** if the Venue has an upcoming Group today, else **Start a group**.
  - Tapping the card opens the Venue sheet.
- **Featured** Venue: at most one, in its own labeled slot above the ranked results. The ranked order is unchanged and Featured never grants the Accessible badge.
- **Sponsored** card: free Players see one after the 3rd result. Premium hides it.
- After a search: results ranked with a short reason line ("Lit · open till 10 PM · route confirmed 3 days ago") and warnings ("Restroom not verified").

### Venue sheet

- Header with a court illustration (by sport), back, save and share buttons.
- Name, pills: sport, Fee (icon and text: Free, Paid or Fee not known), Access type (Public, Booking required or Members only), Open · till X.
- Facts row: **Hours**, **Surface**, and a sport-specific fact (Hoops for basketball, Courts for tennis…).
- **Accessibility** grid: the 12 pictograms with a 4-state legend (Yes, Partial, No, Unverified). Each pictogram shows its state with a corner icon (✓, half circle, ✕, ?). Unverified is drawn grey and dashed. Tapping a pictogram shows its description, sources and last confirmation.
- Confidence bar: 5 segments plus "Confirmed 3 days ago by 4 players".
- **Read aloud** button (icon and text; it becomes "Stop reading" while speaking): says the Venue name and its accessibility summary with the device voice (`expo-speech`). A verified Yes is said "yes", an estimated Yes "yes, estimated, not confirmed recently", Unverified "not verified"; it also says how recently a Player confirmed it. Leaving the screen stops it (ADR-0020).
- **Gear for <sport>** card, labeled "Affiliate link: Playable may earn a commission" (fictional).
- **Booking help** (Premium) on Venues with booking or a fee.
- Upcoming Groups at this Venue, and Events found online for this Venue.
- **I played here**: Check-in flow. **Report a problem**: Correction flow.

### Check-in ("I played here")

Modal. The Player gets +20 Points, then up to **3 Targeted questions**, one per screen, on the least certain facts ("Was the lighting good enough to play in the evening?"). Answers are one tap: Yes / Partly / No / Not sure, each +10 Points except "Not sure". The end screen says "Thanks! +50 points. This venue is now more reliable for the next player." and shows the Confidence going up. If the Player crosses 500 Points, it offers "You can now give $5 → Give".

### Report a problem (Correction)

Modal with three reasons: **Wrong hours**, **Wrong accessibility info** (pick the pictogram, then the right state), **Out of date / Venue closed or gone**. A Correction is stored as a dated observation that lowers the Confidence of that fact. No Points (to avoid farming).

### Groups

- Title "Groups · Play with people near you". Segmented control: **Today · This week · Adaptive**.
- **Filters**, free for every Player (ADR-0017, ADR-0020): sport (All plus the sports present), distance (Any, 1, 3, 5, 10 mi) and an **Adaptive only** toggle. An empty result shows a text and a **Clear filters** action. Saved filters and an alert for a new matching Group are Premium, "after the demo".
- Group cards: title, Venue and distance, day and time, avatars + "7/10 going", tags (Beginners welcome, Open to all, Level 2), button **Join**, **Waitlist** (when full) or **Going ✓** / **Leave**.
- **Events found online** section: same card shape, tagged "Found online by AI · 2 days ago", source name, button **Open source** and secondary **Make it a group**.
- Footer banner: "Public venues only · report any behavior · code of conduct".
- **Start a group** (from a Venue or the card): sport, title (prefilled "Pick-up basketball"), day, time, duration, places, level, Beginners welcome, Adaptive sport. Premium adds **Repeat weekly** (2 to 4 weeks) and invite text.
- Free Players see one Sponsored card in Groups.

### Give

- Points balance, with progress to the next $5 ("460 / 500").
- How to earn: Check-in +20, each answer +10. Daily goal (1 Check-in) and monthly goal (10 answers).
- Charities (fictional, labelled "Example partners: real partners to be signed"): one adaptive-sports charity and one homeless-support charity.
- **Give $5** (500 Points): pick a charity, confirm, receipt card "Funded by [sponsor]: Playable never pays out money to Players". Total donated by the Player and by the community (demo number). Each Donation takes $5 from a fictional Sponsor's budget, in turn. When no Sponsor has $5 left, Give says "Donations are paused until a Sponsor adds funds. Your Points are kept."

### Premium

- Price "$34.99/year" and "Demo: no payment is taken". Buttons **Start Premium (demo)** and **End Premium (demo)**.
- Unlocks advanced filters (Verified only, lighting, indoor, surface, open at), Booking help and Repeat weekly. Hides Sponsored cards.
- Locked features show a lock icon and the text "Premium". Premium never locks pictograms, Confidence, Source or the Accessible badge (ADR-0017).
- Alerts are shown as "after the demo".

### Profile

- **Premium** row opens the Premium screen.
- Persona switch: Alex ↔ Maya.
- Accessibility profile: the 12 pictograms as toggles (optional, "used only to rank Venues for you").
- Favorite sports.
- Home and Work locations (used by "near work" searches): set from the current location or the map center. Once set, they show on the Map as "Home" and "Work" pins (icon and text), never sent anywhere.
- **Reset demo**: wipes the database and re-seeds.
- About: OpenStreetMap attribution (for later real data), "Demo data: real Venues from public pages with demo accessibility data; fictional people".

## Out of scope for this prototype

Accounts and login, a shared backend, the real AI scraper (Events are mock data), adding new Venues, real payments for Premium, sponsor billing, real payments to charities, push notifications.

## Business model (for context only, nothing to build)

Free to find and play. Premium at $34.99/year (alerts, advanced filters, booking help, group tools, no ads). Sponsors (adaptive sport, health, equipment), featured Venue listings, then affiliation and ads. Points become Donations always funded by Sponsors, never paid out to Players.
