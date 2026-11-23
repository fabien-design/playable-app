// Copies the public Venue catalog (Supabase) into local SQLite. Never touches fictional Venues,
// Player/manager/Correction observations, Groups or Players.
import { and, eq, inArray } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { db as appDb } from "@/db/client";
import * as schema from "@/db/schema";
import type { AccessType, Illustration } from "@/db/schema";
import type { SportKey } from "@/domain/catalog";
import { defaultFee, type VenueFee } from "@/domain/venueFee";
import { factToObservation, type SeedFact } from "@/db/seed/observations";

import { fetchCatalogFromSupabase, getSupabase } from "./supabase";

type SyncDb = BaseSQLiteDatabase<"sync", any, typeof schema>;

const FEES: readonly string[] = ["free", "paid", "unknown"];
function feeOf(raw: string | null | undefined, access: AccessType): VenueFee {
  return raw && FEES.includes(raw) ? (raw as VenueFee) : defaultFee(access);
}

export type RemoteVenue = {
  id: string;
  name: string;
  address?: string | null;
  lat: number;
  lng: number;
  sports?: string[] | null;
  access_type?: string | null;
  fee?: string | null;
  indoor?: boolean | null;
  opening_hours?: string | null;
  not_seen_since?: string | null;
};
export type RemoteFact = {
  venue_id: string;
  field: string;
  value: string;
  quote?: string | null;
  source_url?: string | null;
  source_name?: string | null;
  method?: string | null;
  observed_at?: string | null;
};
export type CatalogPayload = { venues: unknown[]; facts: unknown[] };
export type CatalogFetcher = () => Promise<CatalogPayload>;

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

function cityFromAddress(address: string | null | undefined): { city: string; neighborhood: string } {
  if (address) {
    const parts = address.split(",").map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      const city = parts[1].replace(/\b[A-Z]{2}\b.*$/, "").trim() || parts[1];
      return { city, neighborhood: city };
    }
  }
  return { city: "Boston", neighborhood: "Boston" };
}

export async function syncCatalog(
  db: SyncDb,
  fetchCatalog: CatalogFetcher,
  now: Date,
): Promise<{ venues: number; facts: number } | null> {
  void now;
  try {
    const payload = await fetchCatalog();
    const venues = (payload.venues ?? []) as RemoteVenue[];
    const facts = (payload.facts ?? []) as RemoteFact[];

    return db.transaction((tx) => {
      const existing = new Set(tx.select({ id: schema.venues.id }).from(schema.venues).all().map((r) => r.id));
      const ids: string[] = [];
      for (const v of venues) {
        if (v.id.startsWith("venue_")) continue;
        ids.push(v.id);
        const sports = (v.sports ?? []) as SportKey[];
        if (existing.has(v.id)) {
          tx.update(schema.venues)
            .set({
              name: v.name,
              lat: v.lat,
              lng: v.lng,
              sports,
              accessType: (v.access_type ?? "public") as AccessType,
              fee: feeOf(v.fee, (v.access_type ?? "public") as AccessType),
              indoor: v.indoor ?? false,
              openingHours: v.opening_hours ?? null,
            })
            .where(eq(schema.venues.id, v.id))
            .run();
        } else {
          const { city, neighborhood } = cityFromAddress(v.address);
          tx.insert(schema.venues)
            .values({
              id: v.id,
              name: v.name,
              sports,
              lat: v.lat,
              lng: v.lng,
              city,
              neighborhood,
              accessType: (v.access_type ?? "public") as AccessType,
              fee: feeOf(v.fee, (v.access_type ?? "public") as AccessType),
              indoor: v.indoor ?? false,
              openingHours: v.opening_hours ?? null,
              illustration: illustrationFor(sports[0]),
              isDemo: false,
            })
            .run();
          existing.add(v.id);
        }
      }

      // Delete only what a sync owns: earlier sync rows (_cat id) or rows whose page is re-read now.
      const urlsByVenue = new Map<string, Set<string>>();
      for (const f of facts) {
        if (!f.source_url) continue;
        if (!urlsByVenue.has(f.venue_id)) urlsByVenue.set(f.venue_id, new Set());
        urlsByVenue.get(f.venue_id)!.add(f.source_url);
      }
      for (const id of ids) {
        const urls = urlsByVenue.get(id);
        const rows = tx
          .select()
          .from(schema.observations)
          .where(and(eq(schema.observations.venueId, id), inArray(schema.observations.source, ["ai", "city"])))
          .all();
        for (const o of rows) {
          if (/_cat\d+$/.test(o.id) || (o.sourceUrl && urls?.has(o.sourceUrl))) {
            tx.delete(schema.observations).where(eq(schema.observations.id, o.id)).run();
          }
        }
      }

      let factCount = 0;
      facts.forEach((f, i) => {
        if (!ids.includes(f.venue_id)) return;
        const seed: SeedFact = {
          field: f.field,
          value: f.value,
          quote: f.quote ?? undefined,
          sourceUrl: f.source_url ?? undefined,
          sourceName: f.source_name ?? undefined,
          observedAt: f.observed_at ?? undefined,
          method: f.method === "parser" ? "parser" : "ai",
        };
        const o = factToObservation(seed, f.venue_id);
        tx.insert(schema.observations)
          .values({ ...o, id: `obs_${f.venue_id}_${f.field}_cat${i}` })
          .run();
        factCount += 1;
      });

      return { venues: ids.length, facts: factCount };
    });
  } catch (e) {
    console.log(`[CATALOG] sync failed: ${e instanceof Error ? e.message : String(e)}`);
    return null;
  }
}

/** Fire-and-forget sync against the app database; call once after the seed. */
export function syncCatalogInBackground(): void {
  const client = getSupabase();
  if (!client) {
    console.log("[CATALOG] skipped (not configured)");
    return;
  }
  syncCatalog(appDb, () => fetchCatalogFromSupabase(client), new Date())
    .then((r) => {
      if (r) console.log(`[CATALOG] synced ${r.venues} venues, ${r.facts} facts`);
    })
    .catch((e: unknown) => console.log(`[CATALOG] ${String(e)}`));
}
