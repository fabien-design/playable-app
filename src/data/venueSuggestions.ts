// Player suggestions for a Venue: an added link or a moved pin. Applied at once on this phone
// (the moved pin replaces the catalog spot in every Venue view). Rules in src/domain/venueSuggestions.ts.
import { desc, eq } from "drizzle-orm";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { randomUUID } from "expo-crypto";

import { db } from "@/db/client";
import { venues, venueSuggestions, type VenueSuggestion } from "@/db/schema";
import type { LatLng } from "@/domain/distance";
import { checkPinMove, checkSuggestedLink } from "@/domain/venueSuggestions";

export type { VenueSuggestion };

type Result = { ok: true } | { ok: false; error: string };

export function useVenueSuggestions(venueId: string): VenueSuggestion[] {
  const { data } = useLiveQuery(
    db.select().from(venueSuggestions).where(eq(venueSuggestions.venueId, venueId)).orderBy(desc(venueSuggestions.createdAt)),
    [venueId],
  );
  return data;
}

export function addVenueLink(venueId: string, playerId: string, input: string, label?: string, now = new Date()): Result {
  const c = checkSuggestedLink(input, label);
  if (!c.ok) return c;
  db.insert(venueSuggestions)
    .values({ id: randomUUID(), venueId, playerId, kind: "link", url: c.url, label: c.label, lat: null, lng: null, createdAt: now.toISOString() })
    .run();
  return { ok: true };
}

export function moveVenuePin(venueId: string, playerId: string, from: LatLng, to: LatLng, now = new Date()): Result {
  const v = db.select({ id: venues.id }).from(venues).where(eq(venues.id, venueId)).get();
  if (!v) return { ok: false, error: "This Venue no longer exists." };
  const c = checkPinMove(from, to);
  if (!c.ok) return c;
  db.insert(venueSuggestions)
    .values({ id: randomUUID(), venueId, playerId, kind: "location", url: null, label: null, lat: to.lat, lng: to.lng, createdAt: now.toISOString() })
    .run();
  return { ok: true };
}

export function removeVenueSuggestion(id: string): void {
  db.delete(venueSuggestions).where(eq(venueSuggestions.id, id)).run();
}
