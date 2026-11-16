// Seed observations. Real venues get FAKED accessibility statuses (source "demo", never verified)
// plus the AI facts found in venues.json (source "ai"). Deterministic. See docs/DATA.md.
import { PICTOGRAM_KEYS, type FieldKey, type ObservationValue } from "@/domain/catalog";
import { daysAgo } from "@/domain/time";

import type { NewObservation, NewVenue } from "../schema";
import realFile from "./ai/venues.json";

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

export function buildObservations(venues: NewVenue[], now: Date): NewObservation[] {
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
      rows.push({
        id: `obs_${venue.id}_${f.field}_ai${i}`,
        venueId: venue.id,
        field: f.field as FieldKey,
        value: f.value as ObservationValue,
        source: "ai",
        playerId: null,
        checkinId: null,
        observedAt: realFile.generatedAt,
        sourceUrl: f.sourceUrl,
        sourceName: f.sourceName,
        quote: f.quote,
      });
    });
  });

  return rows;
}
