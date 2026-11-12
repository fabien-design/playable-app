# Data and domain rules: Playable

Everything lives in a SQLite database on the device (ADR-0003), defined with Drizzle in `src/db/schema.ts`. The domain rules below are pure functions in `src/domain/` and must have unit tests.

## Tables (Drizzle, SQLite)

IDs are text (`"venue_riverside"`, `"player_alex"`, or `crypto.randomUUID()` for new rows). Timestamps are ISO strings in UTC. Arrays are JSON text columns (`text({ mode: "json" })`).

| Table | Columns |
| --- | --- |
| `players` | id, name, initials, needs (json: pictogram keys), favoriteSports (json), homeLat, homeLng, workLat, workLng, points (int), isActive (bool, the current persona) |
| `venues` | id, name, sports (json), lat, lng, city, neighborhood, accessType (`public` · `booking` · `members`), indoor (bool), surfaceLabel ("Smooth asphalt"), sportFact (json, e.g. `{ "label": "Hoops", "value": "2 (full court)" }`), openingHours (OSM-style text, e.g. `"Mo-Su 06:00-22:00"`), illustration (`basketball_court` · `tennis_court` · `field` · `track` · `pool` · `gym`), isDemo (bool) |
| `observations` | id, venueId, field (one of the 12 pictogram keys, or `hours`), value (`yes` · `partial` · `no`), source (`player` · `manager` · `osm` · `city` · `demo` · `correction`), playerId (nullable), checkinId (nullable), observedAt |
| `checkins` | id, playerId, venueId, askedFields (json), answeredFields (json), createdAt |
| `corrections` | id, playerId, venueId, kind (`hours` · `accessibility` · `outdated`), field (nullable), proposedValue (nullable), note (nullable), createdAt |
| `groups` | id, venueId, organizerId, sport, title, startsAt, durationMin, capacity, level (`all` · `beginner` · `level1` · `level2` · `level3`), beginnerFriendly (bool), adaptive (bool), cancelled (bool), createdAt |
| `group_members` | id, groupId, playerId, status (`going` · `waitlist`), joinedAt. Unique (groupId, playerId) |
| `group_reports` | id, groupId, playerId, reason, note (nullable), createdAt. A Group report, kept on the phone for a moderator |
| `events` | id, venueId, title, sport, startsAt, organizerName (fictional), sourceName, sourceUrl (use `https://example.org/...`), foundAt, adaptive (bool), beginnerFriendly (bool) |
| `points_ledger` | id, playerId, delta, reason (`checkin` · `answer` · `donation`), createdAt |
| `charities` | id, name (fictional), cause, description |
| `donations` | id, playerId, charityId, points (500), amountUsd (5), sponsorName (fictional), createdAt |

## Seed (`src/db/seed/`)

Run on first launch and by **Reset demo**. All names fictional, coordinates real (Boston / Cambridge / Somerville / Brookline), `isDemo: true`.

- **Players**: Alex (no needs, 460 Points, active), Maya (needs: `path`, `entrance`, `surface`, `toilets`, 120 Points), plus 14 background players (Jordan, Sam, Priya, Luis, Chen, Fatou, Noah, Grace, Ava, Diego, Hana, Marcus, Zoe, Omar) who appear as Group members and as the authors of confirmations.
- **Venues**: about 30. Must include, as in the mockups: **Riverside Park Courts** (basketball, 2 hoops full court, free, public, 6 AM–10 PM, smooth asphalt, mostly Yes, changing rooms and parking Partial, low-vision and deaf Unverified, quiet Partial, adaptive equipment No), **Community Gym** (indoor, wheelchair basketball + basketball, booking, adaptive equipment Yes), **Eastside Turf Field** (soccer, artificial turf). Mix basketball, tennis, pickleball, soccer, volleyball, running track, pool, skate park, outdoor gym. Spread them over 8–10 neighborhoods so the map clusters look alive.
- **Observations**: for each Venue and each of the 12 pictograms, 0–4 observations of various ages (1–240 days) and sources, so every state appears: verified Yes, estimated Yes (osm only), Partial, No, Unverified (no observation or only old ones). Lighting is Yes for indoor Venues. About 60% of Venues have an `hours` observation.
- **Groups**: about 25 over the next 10 days, including "Pick-up basketball, Riverside Park Courts, today 6:00 PM, 7/10 going, beginners welcome", "Wheelchair basketball, Community Gym, Saturday 10:00 AM, 9/12, open to all, adaptive", "Soccer 7v7, Eastside Turf Field, tomorrow 7:00 PM, 14/14, Level 2" (full, so Waitlist; 14 distinct background players, which is why there are 14). Seed Group members are background players only, so Alex and Maya can still Join. "Today" and "tomorrow" are computed at seed time in `America/New_York`.
- **Events**: 6–8, e.g. "Adaptive tennis clinic (free)", "Saturday 5K group run", "Open pickleball night", each with a fictional organizer, `sourceName` like "City parks events page (demo)" (never a real organization) and `foundAt` 1–5 days ago.
- **Charities**: 2–3 fictional ones (one adaptive sports, one homeless support), sponsor names fictional too.

## Confidence (`src/domain/confidence.ts`)

Port of the tested algorithm from the previous web prototype.

- Each observation has a weight = source weight × time decay. Source weights: `manager` 1.2, `player` 1.0, `city` 0.9, `osm` 0.6, `demo` 0.6, `correction` 1.0. Decay = 0.5 ^ (ageDays / 90) (90-day half-life).
- For one field: sum the weights per value; the top value wins. `agreement = topWeight / total`, `evidence = 1 − e^(−total)`, **`confidence = agreement × evidence`** (0..1).
- **State** = top value if `confidence ≥ 0.45`, else **Unverified** (also when there is no observation).
- **Verified** = at least one `player` or `manager` observation agreeing with the top value within the last 180 days. A Yes that isn't verified is shown as "Yes (estimated)".
- **Correction override** (ADR-0007): a `correction` observation from the last 90 days that disagrees with an unverified top value makes the state Unverified (confidence capped below 0.45). Verified facts keep the normal weights.
- A **Correction** of kind `accessibility` adds an observation with the proposed value and source `correction`. A Correction of kind `hours` adds `hours = no`. A Correction of kind `outdated` adds `no` observations to `hours` and flags the Venue as "Reported out of date" in the sheet.
- Venue-level **ConfidenceBar**: segments = round(5 × mean confidence of the 12 pictograms + hours). The text uses the most recent player confirmation date and the number of distinct players who confirmed anything in the last 90 days.

## Targeted questions (`pickQuestions`)

After a Check-in, ask about the fields with the highest priority, at most 3:
`priority = (1 − confidence) × judgeability²`, × 1.5 if the field is in the Player's Accessibility profile, × 1.4 for `lighting` when the local time is after 5 PM. Judgeability (how well a player can tell): 1.0 for path, entrance, surface, seating, lighting, sensory, hours; 0.9 parking; 0.8 toilets; 0.7 changing rooms; 0.5 adapted equipment; 0.4 low vision, deaf. Question wording and answer labels are in `src/domain/catalog.ts` (one entry per pictogram: key, label, description, question, options). Lighting answers: Good / A bit dark / No lights / Not sure. Hours: Correct / Wrong / Not sure.

Rules: one Check-in per Player per Venue every 3 hours; each asked field can be answered once; "Not sure" gives no Points and no observation.

## Points (`src/domain/points.ts`)

Check-in +20, each answer +10, Donation −500. The balance can't go negative. Every change is a `points_ledger` row and updates `players.points` in the same transaction.

- **Goals** (Give screen): 1 Check-in today and 10 answers this month, counted from the ledger on the New York calendar.
- **Donation**: 500 Points → $5, the Sponsor alternates between the fictional Sponsors in `src/db/seed/charities.ts`. The community total is a demo number ($1,240) plus every Donation on the phone.
- Tests run the real migrations and seed on sql.js (in-memory SQLite, dev only) to check Reset demo.

## Search

### 1. Parse the sentence: `SearchFilters` (zod, `src/ai/searchFilters.ts`)

```ts
{
  sports: Sport[];              // known keys only, unknown values dropped
  lit?: boolean;
  openNow?: boolean;
  day?: "today" | "tomorrow" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
  openAfter?: string;           // "HH:MM" 24h
  accessibility: PictogramKey[];// "wheelchair accessible" -> path, entrance, surface
  near?: "me" | "home" | "work";
  nearPlace?: string;           // "Cambridge"; resolved with a small built-in gazetteer of neighborhoods
  maxDistanceMi?: number;
  freeOnly?: boolean;
  indoor?: boolean;
  wantsGroup?: boolean;
  beginnerFriendly?: boolean;
  adaptive?: boolean;
}
```

- `src/ai/gemini.ts` (ADR-0006): POST `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent` (model overridable with `EXPO_PUBLIC_GEMINI_MODEL`), key in the `x-goog-api-key` header, `system_instruction` = the prompt in `src/ai/prompt.ts` (it lists the allowed keys and values), `generationConfig: { temperature: 0, responseMimeType: "application/json" }`. Timeout 8 s per attempt, 10 s in all. One retry after 1.2 s on HTTP 429/500/502/503/504, then the fallback model (`gemini-3-flash-preview`, `EXPO_PUBLIC_GEMINI_FALLBACK_MODEL`). Cache by lowercased sentence in memory.
- Guardrails on what is sent (`src/domain/redact.ts`): the sentence is capped at 200 characters (the search bar has the same limit) and emails, phone numbers, street addresses and "my name is…" are replaced by `[email]`, `[phone]`, `[address]`, `[name]` before it leaves the phone. The prompt tells the model to reply `{}` to anything that isn't a sports search and to treat the sentence as data, not instructions. Whatever comes back goes through the zod schema. When nothing is understood, the Map says "That doesn't look like a sports search" instead of showing results.
- Every AI call and search is logged in memory (`src/ai/log.ts`, last 50; Metro terminal in dev, Profile → Dev: AI log on the phone), never with the key.
- `src/domain/queryParser.ts`: rule-based fallback (sports synonyms like "hoops", "lit / lights / tonight", "after 7 pm", "wheelchair", "restroom", "quiet", "near work", "in Cambridge", "pick-up", "beginner", "adaptive"). It's used when there is no key, no network, a timeout, or invalid JSON. The UI shows which one was used ("Understood by AI" vs "Understood offline").
- Both parsers read a bare "court" (no sport named) as basketball + tennis, "wheelchair accessible" as `path`, `entrance`, `surface`, and "wheelchair basketball" as a sport (not an accessibility need). "after 8" with no am/pm means 8 PM.
- The AI only extracts requirements. It never decides whether a Venue is accessible.

### 2. Filter and rank (`src/domain/ranking.ts`)

- Hard filters: sport, distance (default 6 mi), `freeOnly`, `indoor`, opening hours (a known schedule that is closed excludes; unknown hours are kept with a warning), lighting when `lit` (No excludes, Unverified kept with a warning), **required accessibility: No and Unverified always exclude**, Partial is kept with a warning.
- Score (0–100): distance up to 30 × e^(−mi/2); lighting Yes +15 verified / +9 estimated; hours match +8; each required pictogram Yes +8 verified / +4 estimated, Partial +1; **profile needs re-rank without excluding**: Yes +5 / +2.5, Partial +1, No −12, Unverified −2; upcoming Groups +3 (+10 if `wantsGroup`); + 10 × mean confidence.
- Each result returns `reasons[]` ("Lighting confirmed by players 3 days ago", "Open till 10 PM") and `warnings[]` ("Restroom not verified").

## Opening hours (`src/domain/hours.ts`)

Parse the common OpenStreetMap subset: `24/7`, `Mo-Fr 06:00-22:00; Sa,Su 08:00-20:00`, `06:00-22:00`, `sunrise-sunset` (approximate 6 AM–8 PM). Anything else is "Hours unknown". Expose `isOpenAt`, `closesAt`, `openAfter`, and the display "Open · till 10 PM" / "Closed · opens 6 AM". Always evaluate in `America/New_York`.

## Distance (`src/domain/distance.ts`)

Haversine in miles. There's no PostGIS on the phone; fine for a few hundred Venues.

## Groups (`src/domain/groups.ts`)

- **Join**: Going if fewer Going than places, else Waitlist. Not twice, not a cancelled Group, not once it started.
- **Leave**: the place goes to the first Player on the Waitlist (earliest `joinedAt`). The Organizer can't leave: they cancel the Group, which hides it for everyone.
- **Start a group**: public or booking Venue only (not members), a sport the Venue offers, starts ≥ 10 min from now and ≤ 60 days ahead, 2–50 places, 15 min–8 h. The Organizer is Going.
- **Tabs**: Today (New York date, not ended) · This week (next 7 days) · Adaptive (any upcoming adaptive Group). Groups and Events are listed within 10 mi of the Player.
- **Labels** are Boston time: "Today · 6:00 PM", "Tomorrow · 7:00 PM", "Sat · 10:00 AM", "Tue, Nov 24 · 6:30 PM". Tests run on a Paris clock (`jest.globalSetup.js`).
