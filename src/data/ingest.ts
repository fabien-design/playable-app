// Saves an AI extraction (venues, facts, events) into the database, atomically.
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import type { VenueExtraction } from "@/ai/extraction";
import { db as appDb } from "@/db/client";
import * as schema from "@/db/schema";
import type { Illustration } from "@/db/schema";
import { haversineMi } from "@/domain/distance";
import { defaultFee } from "@/domain/venueFee";

type SyncDb = BaseSQLiteDatabase<"sync", any, typeof schema>;

export type IngestMeta = { sourceUrl: string; sourceName: string };
export type IngestResult = {
  venues: { venueId: string; created: boolean; factsAdded: number }[];
  skipped: string[];
};

const MATCH_RADIUS_MI = 150 / 1609.344;

let counter = 0;
function newId(): string {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { randomUUID } = require("expo-crypto");
    if (typeof randomUUID === "function") {
      const id = randomUUID();
      if (typeof id === "string" && id) return id;
    }
  } catch {
    // fall through to the local generator
  }
  counter += 1;
  return `id-${Date.now().toString(36)}-${counter}-${Math.random().toString(36).slice(2, 10)}`;
}

const normName = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();

function illustrationFor(sport: string | undefined): Illustration {
  switch (sport) {
    case "basketball":
    case "wheelchair_basketball":
    case "volleyball":
      return "basketball_court";
    case "tennis":
    case "pickleball":
      return "tennis_court";
    case "running":
      return "track";
    case "swimming":
      return "pool";
    case "fitness":
    case "boccia":
      return "gym";
    default:
      return "field";
  }
}

function cityFromAddress(address: string | undefined): { city: string; neighborhood: string } {
  if (address) {
    const parts = address.split(",").map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      // "123 Main St, Cambridge, MA 02139" -> city = second part
      const city = parts[1].replace(/\b[A-Z]{2}\b.*$/, "").trim() || parts[1];
      return { city, neighborhood: city };
    }
  }
  return { city: "Boston", neighborhood: "Boston" };
}

export function saveExtraction(
  db: SyncDb,
  extraction: VenueExtraction,
  meta: IngestMeta,
  now: Date,
): IngestResult {
  const nowIso = now.toISOString();
  return db.transaction((tx) => {
    const result: IngestResult = { venues: [], skipped: [] };
    for (const v of extraction.venues) {
      const existing = tx.select().from(schema.venues).all();
      const n = normName(v.name);
      const hasCoords = typeof v.lat === "number" && typeof v.lng === "number";
      let match = existing.find((e) => normName(e.name) === n);
      if (!match && hasCoords) {
        let best = MATCH_RADIUS_MI;
        for (const e of existing) {
          const d = haversineMi({ lat: v.lat as number, lng: v.lng as number }, { lat: e.lat, lng: e.lng });
          if (d <= best) {
            best = d;
            match = e;
          }
        }
      }

      let venueId: string;
      let created = false;
      if (match) {
        venueId = match.id;
      } else {
        if (!hasCoords) {
          result.skipped.push(v.name);
          continue;
        }
        venueId = newId();
        created = true;
        const { city, neighborhood } = cityFromAddress(v.address);
        tx.insert(schema.venues)
          .values({
            id: venueId,
            name: v.name,
            sports: v.sports,
            lat: v.lat as number,
            lng: v.lng as number,
            city,
            neighborhood,
            accessType: v.accessType ?? "public",
            fee: defaultFee(v.accessType ?? "public"),
            indoor: v.indoor ?? false,
            surfaceLabel: v.surfaceLabel ?? null,
            openingHours: v.openingHours ?? null,
            illustration: illustrationFor(v.sports[0]),
            isDemo: false,
          })
          .run();
      }

      for (const f of v.facts) {
        tx.insert(schema.observations)
          .values({
            id: newId(),
            venueId,
            field: f.field,
            value: f.value,
            source: "ai",
            playerId: null,
            observedAt: nowIso,
            sourceUrl: meta.sourceUrl,
            sourceName: meta.sourceName,
            quote: f.quote,
          })
          .run();
      }

      const venueSports = match ? match.sports : v.sports;
      for (const e of v.events) {
        const sport = e.sport ?? venueSports[0];
        if (!sport) {
          result.skipped.push(`${e.title} (no sport)`);
          continue;
        }
        tx.insert(schema.events)
          .values({
            id: newId(),
            venueId,
            title: e.title,
            sport,
            startsAt: e.startsAt,
            organizerName: e.organizer ?? meta.sourceName,
            sourceName: meta.sourceName,
            sourceUrl: e.url ?? meta.sourceUrl,
            foundAt: nowIso,
            adaptive: false,
            beginnerFriendly: false,
          })
          .run();
      }

      result.venues.push({ venueId, created, factsAdded: v.facts.length });
    }
    return result;
  });
}

export function saveExtractionToApp(extraction: VenueExtraction, meta: IngestMeta): IngestResult {
  return saveExtraction(appDb, extraction, meta, new Date());
}
