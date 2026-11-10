// Seed observations: for each Venue and each of the 12 pictograms, 0–4 observations of various
// ages and sources, built from profiles so that every Pictogram state appears (see docs/DATA.md,
// "Confidence"). The seed test checks each profile gives its intended state.
import { PICTOGRAM_KEYS, type FieldKey, type ObservationValue, type PictogramKey } from "@/domain/catalog";
import { daysAgo } from "@/domain/time";

import type { NewObservation, NewVenue, ObservationSource } from "../schema";
import { BACKGROUND_IDS } from "./players";
import { COMMUNITY_GYM_ID, EASTSIDE_TURF_ID, RIVERSIDE_ID } from "./venues";

type Obs = { value: ObservationValue; source: ObservationSource; age: [number, number] };

/** Intended state of each profile, once Confidence is computed. */
export const PROFILES = {
  verifiedYes: [
    { value: "yes", source: "player", age: [3, 10] },
    { value: "yes", source: "player", age: [12, 25] },
    { value: "yes", source: "player", age: [40, 60] },
  ],
  verifiedYesManager: [
    { value: "yes", source: "manager", age: [5, 20] },
    { value: "yes", source: "player", age: [8, 30] },
  ],
  estimatedYes: [
    { value: "yes", source: "osm", age: [10, 30] },
    { value: "yes", source: "city", age: [30, 60] },
  ],
  estimatedYesDemo: [
    { value: "yes", source: "demo", age: [5, 20] },
    { value: "yes", source: "osm", age: [20, 40] },
    { value: "yes", source: "city", age: [40, 80] },
  ],
  partial: [
    { value: "partial", source: "player", age: [4, 15] },
    { value: "partial", source: "player", age: [20, 45] },
  ],
  no: [
    { value: "no", source: "player", age: [7, 30] },
    { value: "no", source: "osm", age: [60, 150] },
  ],
  unverifiedNone: [],
  unverifiedOld: [{ value: "yes", source: "osm", age: [200, 240] }],
  unverifiedConflict: [
    { value: "yes", source: "player", age: [20, 40] },
    { value: "no", source: "player", age: [20, 40] },
  ],
} satisfies Record<string, Obs[]>;

export type ProfileName = keyof typeof PROFILES;

export const PROFILE_STATE: Record<ProfileName, { state: "yes" | "partial" | "no" | "unverified"; verified: boolean }> = {
  verifiedYes: { state: "yes", verified: true },
  verifiedYesManager: { state: "yes", verified: true },
  estimatedYes: { state: "yes", verified: false },
  estimatedYesDemo: { state: "yes", verified: false },
  partial: { state: "partial", verified: true },
  no: { state: "no", verified: true },
  unverifiedNone: { state: "unverified", verified: false },
  unverifiedOld: { state: "unverified", verified: false },
  unverifiedConflict: { state: "unverified", verified: false },
};

type Plan = Partial<Record<PictogramKey, ProfileName>>;

/** Hand-written Venues, matching the mockups. */
const FIXED: Record<string, { plan: Required<Plan>; confirmers?: string[]; exactAges?: boolean }> = {
  [RIVERSIDE_ID]: {
    plan: {
      path: "verifiedYes",
      entrance: "verifiedYes",
      surface: "verifiedYes",
      toilets: "verifiedYes",
      changing_rooms: "partial",
      parking: "partial",
      seating: "verifiedYes",
      lighting: "verifiedYes",
      low_vision: "unverifiedNone",
      deaf_hoh: "unverifiedOld",
      sensory: "partial",
      adapted_equipment: "no",
    },
    // "Confirmed 3 days ago by 4 players"
    confirmers: ["player_jordan", "player_sam", "player_priya", "player_luis"],
    exactAges: true,
  },
  [COMMUNITY_GYM_ID]: {
    plan: {
      path: "verifiedYes",
      entrance: "verifiedYes",
      surface: "verifiedYes",
      toilets: "verifiedYes",
      changing_rooms: "verifiedYesManager",
      parking: "partial",
      seating: "verifiedYes",
      lighting: "verifiedYesManager",
      low_vision: "estimatedYes",
      deaf_hoh: "partial",
      sensory: "unverifiedNone",
      adapted_equipment: "verifiedYesManager",
    },
  },
  [EASTSIDE_TURF_ID]: {
    plan: {
      path: "verifiedYes",
      entrance: "partial",
      surface: "estimatedYes",
      toilets: "no",
      changing_rooms: "no",
      parking: "estimatedYes",
      seating: "verifiedYes",
      lighting: "verifiedYes",
      low_vision: "unverifiedNone",
      deaf_hoh: "unverifiedNone",
      sensory: "unverifiedConflict",
      adapted_equipment: "no",
    },
  },
};

const WEIGHTED: [ProfileName, number][] = [
  ["verifiedYes", 22],
  ["verifiedYesManager", 4],
  ["estimatedYes", 16],
  ["estimatedYesDemo", 6],
  ["partial", 15],
  ["no", 10],
  ["unverifiedNone", 14],
  ["unverifiedOld", 7],
  ["unverifiedConflict", 6],
];

/** Small deterministic PRNG so every phone gets the same seed. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted(rand: () => number): ProfileName {
  const total = WEIGHTED.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [name, w] of WEIGHTED) {
    r -= w;
    if (r < 0) return name;
  }
  return WEIGHTED[0][0];
}

/** Which profile each pictogram of a Venue uses. */
export function planFor(venue: NewVenue, rand: () => number): Required<Plan> {
  const fixed = FIXED[venue.id];
  if (fixed) return fixed.plan;
  const plan = {} as Required<Plan>;
  for (const key of PICTOGRAM_KEYS) plan[key] = pickWeighted(rand);
  // Lighting is Yes for indoor Venues.
  if (venue.indoor) plan.lighting = rand() < 0.6 ? "verifiedYes" : "estimatedYes";
  return plan;
}

/** About 60% of Venues get an `hours` observation; Riverside always does. */
function hasHoursObservation(index: number, venue: NewVenue) {
  return venue.openingHours != null && (venue.id === RIVERSIDE_ID || index % 5 < 3);
}

export function buildObservations(venues: NewVenue[], now: Date): NewObservation[] {
  const rand = mulberry32(20261110);
  const rows: NewObservation[] = [];
  let confirmer = 0;

  venues.forEach((venue, index) => {
    const fixed = FIXED[venue.id];
    const pool = fixed?.confirmers ?? BACKGROUND_IDS;
    const plan = planFor(venue, rand);

    const add = (field: FieldKey, profile: ProfileName) => {
      PROFILES[profile].forEach((o: Obs, i: number) => {
        const [min, max] = o.age;
        const age = fixed?.exactAges ? min : min + Math.floor(rand() * (max - min + 1));
        const isPlayer = o.source === "player";
        rows.push({
          id: `obs_${venue.id}_${field}_${i}`,
          venueId: venue.id,
          field,
          value: o.value,
          source: o.source,
          playerId: isPlayer ? pool[confirmer++ % pool.length] : null,
          checkinId: null,
          observedAt: daysAgo(now, age).toISOString(),
        });
      });
    };

    for (const key of PICTOGRAM_KEYS) add(key, plan[key]);
    if (hasHoursObservation(index, venue)) add("hours", index % 2 === 0 ? "verifiedYes" : "estimatedYes");
  });

  return rows;
}
