// Seed observations. Real venues get FAKED accessibility statuses (source "demo", never verified)
// plus the AI facts found in venues.json (source "ai"). Deterministic. See docs/DATA.md.
import { PICTOGRAM_KEYS, type FieldKey, type ObservationValue, type PictogramKey } from "@/domain/catalog";
import { daysAgo } from "@/domain/time";

import type { NewObservation, NewVenue, ObservationSource } from "../schema";
import realFile from "./ai/venues.json";
import { COMMUNITY_GYM_ID, DEMO_VENUES, EASTSIDE_TURF_ID, RIVERSIDE_ID } from "./demoVenues";
import { BACKGROUND_IDS } from "./players";

type Obs = { value: ObservationValue; age: [number, number] };

/** Demo profiles: each gives its intended state once Confidence is computed. Never verified. */
export const PROFILES = {
  yes: [
    { value: "yes", age: [3, 20] },
    { value: "yes", age: [20, 50] },
  ],
  partial: [
    { value: "partial", age: [4, 20] },
    { value: "partial", age: [20, 50] },
  ],
  no: [
    { value: "no", age: [5, 25] },
    { value: "no", age: [30, 60] },
  ],
  none: [],
  conflict: [
    { value: "yes", age: [20, 40] },
    { value: "no", age: [20, 40] },
  ],
} satisfies Record<string, Obs[]>;

export type ProfileName = keyof typeof PROFILES;

const WEIGHTED: [ProfileName, number][] = [
  ["yes", 45],
  ["partial", 16],
  ["no", 12],
  ["none", 17],
  ["conflict", 10],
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

export type SeedFact = {
  field: string;
  value: string;
  quote?: string;
  sourceUrl?: string;
  sourceName?: string;
  observedAt?: string;
  method?: "ai" | "parser";
};

/** Turns a sourced venues.json fact into an observation row (source "city" for parser facts, else "ai"). */
export function factToObservation(fact: SeedFact, venueId: string): NewObservation {
  return {
    id: `obs_${venueId}_${fact.field}_fact`,
    venueId,
    field: fact.field as FieldKey,
    value: fact.value as ObservationValue,
    source: fact.method === "parser" ? "city" : "ai",
    playerId: null,
    checkinId: null,
    observedAt: fact.observedAt ?? realFile.generatedAt,
    sourceUrl: fact.sourceUrl,
    sourceName: fact.sourceName,
    quote: fact.quote,
  };
}

function buildRealObservations(venues: NewVenue[], now: Date): NewObservation[] {
  const rand = mulberry32(20261110);
  const rows: NewObservation[] = [];

  venues.forEach((venue) => {
    const real = realFile.venues.find((r) => r.id === venue.id);
    const aiFields = new Set<string>((real?.facts ?? []).map((f) => f.field));

    const add = (field: FieldKey, profile: ProfileName) => {
      (PROFILES[profile] as Obs[]).forEach((o, i) => {
        const [min, max] = o.age;
        const age = min + Math.floor(rand() * (max - min + 1));
        rows.push({
          id: `obs_${venue.id}_${field}_${i}`,
          venueId: venue.id,
          field,
          value: o.value,
          source: "demo",
          playerId: null,
          checkinId: null,
          observedAt: daysAgo(now, age).toISOString(),
        });
      });
    };

    for (const key of PICTOGRAM_KEYS) {
      const profile = pickWeighted(rand);
      if (!aiFields.has(key)) add(key, profile);
    }
    if (venue.openingHours) add("hours", "yes");

    (real?.facts ?? []).forEach((f, i) => {
      // JSON imports type "method" as string; factToObservation treats anything but "parser" as AI.
      const o = factToObservation({ ...f, method: f.method === "parser" ? "parser" : "ai" } as SeedFact, venue.id);
      rows.push({ ...o, id: `obs_${venue.id}_${f.field}_ai${i}` });
    });
  });

  return rows;
}

// --- Fictional "(demo)" Venues: old profiles so every Pictogram state shows (verified, estimated, conflicting).

type FObs = { value: ObservationValue; source: ObservationSource; age: [number, number] };

/** Intended state of each profile, once Confidence is computed. */
const FICTIONAL_PROFILES = {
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
} satisfies Record<string, FObs[]>;

type FictionalProfile = keyof typeof FICTIONAL_PROFILES;

type FPlan = Partial<Record<PictogramKey, FictionalProfile>>;

/** Hand-written Venues, matching the mockups. */
const FFIXED: Record<string, { plan: Required<FPlan>; confirmers?: string[]; exactAges?: boolean }> = {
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

const FWEIGHTED: [FictionalProfile, number][] = [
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

function fpickWeighted(rand: () => number): FictionalProfile {
  const total = FWEIGHTED.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [name, w] of FWEIGHTED) {
    r -= w;
    if (r < 0) return name;
  }
  return FWEIGHTED[0][0];
}

/** Which profile each pictogram of a Venue uses. */
function fplanFor(venue: NewVenue, rand: () => number): Required<FPlan> {
  const fixed = FFIXED[venue.id];
  if (fixed) return fixed.plan;
  const plan = {} as Required<FPlan>;
  for (const key of PICTOGRAM_KEYS) plan[key] = fpickWeighted(rand);
  // Lighting is Yes for indoor Venues.
  if (venue.indoor) plan.lighting = rand() < 0.6 ? "verifiedYes" : "estimatedYes";
  return plan;
}

/** About 60% of Venues get an `hours` observation; Riverside always does. */
function fhasHours(index: number, venue: NewVenue) {
  return venue.openingHours != null && (venue.id === RIVERSIDE_ID || index % 5 < 3);
}

function buildFictionalObservations(venues: NewVenue[], now: Date): NewObservation[] {
  const rand = mulberry32(20261111);
  const rows: NewObservation[] = [];
  let confirmer = 0;

  venues.forEach((venue, index) => {
    const fixed = FFIXED[venue.id];
    const pool = fixed?.confirmers ?? BACKGROUND_IDS;
    const plan = fplanFor(venue, rand);

    const add = (field: FieldKey, profile: FictionalProfile) => {
      FICTIONAL_PROFILES[profile].forEach((o: FObs, i: number) => {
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
    if (fhasHours(index, venue)) add("hours", index % 2 === 0 ? "verifiedYes" : "estimatedYes");
  });

  return rows;
}

export function buildObservations(venues: NewVenue[], now: Date): NewObservation[] {
  const fictional = new Set(DEMO_VENUES.map((v) => v.id));
  return [
    ...buildRealObservations(
      venues.filter((v) => !fictional.has(v.id)),
      now,
    ),
    ...buildFictionalObservations(
      venues.filter((v) => fictional.has(v.id)),
      now,
    ),
  ];
}
