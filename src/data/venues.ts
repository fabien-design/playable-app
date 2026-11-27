// Venue repository and hooks. Each Venue comes with its computed Confidence, hours and distance.
import { asc, eq } from "drizzle-orm";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { useEffect, useMemo, useState } from "react";

import type { PictogramKey } from "@/domain/catalog";
import { meetsNeeds, requiredNeeds, venueConfidenceSummary, type VenueConfidenceSummary } from "@/domain/confidence";
import { haversineMi, type LatLng } from "@/domain/distance";
import { openStatus, parseHours, type OpenStatus, type Schedule } from "@/domain/hours";
import { db } from "@/db/client";
import { groups, observations, venues, venueSuggestions, type Illustration, type Observation, type Venue } from "@/db/schema";
import { latestLocation } from "@/domain/venueSuggestions";

import { useActivePlayer } from "./hooks";

export type { Illustration, Venue };

export type VenueView = Venue & {
  summary: VenueConfidenceSummary;
  schedule: Schedule;
  open: OpenStatus;
  distanceMi: number | null;
  /** Every required pictogram (the Player's profile, or route + entrance + surface) is a Player-confirmed Yes. */
  accessible: boolean;
  /** Lighting is Yes (confirmed or estimated). */
  lit: boolean;
  /** A Player moved the pin on this phone (lat/lng are the moved spot). */
  movedByPlayer: boolean;
};

type SuggestionRow = typeof venueSuggestions.$inferSelect;

function groupSuggestions(rows: SuggestionRow[]): Map<string, SuggestionRow[]> {
  const map = new Map<string, SuggestionRow[]>();
  for (const r of rows) map.set(r.venueId, [...(map.get(r.venueId) ?? []), r]);
  return map;
}

/** Re-renders every `ms` so "Open · till 10 PM" stays current. */
export function useNow(ms = 60_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

function toView(raw: Venue, obs: Observation[], needs: readonly PictogramKey[], origin: LatLng | null, now: Date, sugg: SuggestionRow[] = []): VenueView {
  const moved = latestLocation(sugg);
  const v = moved ? { ...raw, lat: moved.lat, lng: moved.lng } : raw;
  const summary = venueConfidenceSummary(obs, now);
  const schedule = parseHours(v.openingHours);
  return {
    ...v,
    summary,
    schedule,
    open: openStatus(schedule, now),
    distanceMi: origin ? haversineMi(origin, { lat: v.lat, lng: v.lng }) : null,
    accessible: meetsNeeds(summary.pictograms, requiredNeeds(needs)),
    lit: summary.pictograms.lighting.state === "yes",
    movedByPlayer: moved !== null,
  };
}

function groupByVenue(rows: Observation[]): Map<string, Observation[]> {
  const map = new Map<string, Observation[]>();
  for (const o of rows) {
    const list = map.get(o.venueId);
    if (list) list.push(o);
    else map.set(o.venueId, [o]);
  }
  return map;
}

/** All Venues for the Map, live. */
export function useVenueViews(origin: LatLng | null): VenueView[] {
  const player = useActivePlayer();
  const { data: venueRows } = useLiveQuery(db.select().from(venues).orderBy(asc(venues.name)));
  const { data: obsRows } = useLiveQuery(db.select().from(observations));
  const { data: suggRows } = useLiveQuery(db.select().from(venueSuggestions));
  const now = useNow();
  const needs = player?.needs;

  return useMemo(() => {
    const byVenue = groupByVenue(obsRows);
    const sugg = groupSuggestions(suggRows);
    return venueRows.map((v) => toView(v, byVenue.get(v.id) ?? [], needs ?? [], origin, now, sugg.get(v.id)));
  }, [venueRows, obsRows, suggRows, needs, origin, now]);
}

/** One Venue for its Venue sheet, live. Null while loading or if it doesn't exist. */
export function useVenueView(id: string, origin: LatLng | null): VenueView | null {
  const player = useActivePlayer();
  const { data: venueRows } = useLiveQuery(db.select().from(venues).where(eq(venues.id, id)), [id]);
  const { data: obsRows } = useLiveQuery(db.select().from(observations).where(eq(observations.venueId, id)), [id]);
  const { data: suggRows } = useLiveQuery(db.select().from(venueSuggestions).where(eq(venueSuggestions.venueId, id)), [id]);
  const now = useNow();
  const needs = player?.needs;

  return useMemo(() => {
    const v = venueRows[0];
    return v ? toView(v, obsRows, needs ?? [], origin, now, suggRows) : null;
  }, [venueRows, obsRows, suggRows, needs, origin, now]);
}

export type UpcomingGroup = { venueId: string; startsAt: string; beginnerFriendly: boolean; adaptive: boolean };

/** Upcoming, not cancelled Groups by Venue (for ranking). */
export function useUpcomingGroupsByVenue(): Map<string, UpcomingGroup[]> {
  const { data } = useLiveQuery(
    db
      .select({ venueId: groups.venueId, startsAt: groups.startsAt, beginnerFriendly: groups.beginnerFriendly, adaptive: groups.adaptive })
      .from(groups)
      .where(eq(groups.cancelled, false)),
  );
  const now = useNow();
  return useMemo(() => {
    const map = new Map<string, UpcomingGroup[]>();
    for (const g of data) {
      if (new Date(g.startsAt).getTime() < now.getTime()) continue;
      const list = map.get(g.venueId);
      if (list) list.push(g);
      else map.set(g.venueId, [g]);
    }
    return map;
  }, [data, now]);
}
