// Venue repository and hooks. Each Venue comes with its computed Confidence, hours and distance.
import { and, asc, eq } from "drizzle-orm";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { useEffect, useMemo, useState } from "react";

import type { PictogramKey } from "@/domain/catalog";
import { meetsNeeds, requiredNeeds, venueConfidenceSummary, type VenueConfidenceSummary } from "@/domain/confidence";
import { haversineMi, type LatLng } from "@/domain/distance";
import { openStatus, parseHours, type OpenStatus, type Schedule } from "@/domain/hours";
import { nyParts } from "@/domain/time";
import { db } from "@/db/client";
import { groups, observations, venues, type Group, type Illustration, type Observation, type Venue } from "@/db/schema";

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
};

/** Re-renders every `ms` so "Open · till 10 PM" stays current. */
export function useNow(ms = 60_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

function toView(v: Venue, obs: Observation[], needs: readonly PictogramKey[], origin: LatLng | null, now: Date): VenueView {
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
  const now = useNow();
  const needs = player?.needs;

  return useMemo(() => {
    const byVenue = groupByVenue(obsRows);
    return venueRows.map((v) => toView(v, byVenue.get(v.id) ?? [], needs ?? [], origin, now));
  }, [venueRows, obsRows, needs, origin, now]);
}

/** One Venue for its Venue sheet, live. Null while loading or if it doesn't exist. */
export function useVenueView(id: string, origin: LatLng | null): VenueView | null {
  const player = useActivePlayer();
  const { data: venueRows } = useLiveQuery(db.select().from(venues).where(eq(venues.id, id)), [id]);
  const { data: obsRows } = useLiveQuery(db.select().from(observations).where(eq(observations.venueId, id)), [id]);
  const now = useNow();
  const needs = player?.needs;

  return useMemo(() => {
    const v = venueRows[0];
    return v ? toView(v, obsRows, needs ?? [], origin, now) : null;
  }, [venueRows, obsRows, needs, origin, now]);
}

/** The next Group today (New York) at this Venue that hasn't ended, for the card's Join button. */
export function useTodayGroup(venueId: string | null): Group | null {
  const { data } = useLiveQuery(
    db
      .select()
      .from(groups)
      .where(and(eq(groups.venueId, venueId ?? ""), eq(groups.cancelled, false)))
      .orderBy(asc(groups.startsAt)),
    [venueId],
  );
  const now = useNow();
  return useMemo(() => {
    const today = nyParts(now);
    return (
      data.find((g) => {
        const start = new Date(g.startsAt);
        const p = nyParts(start);
        const ended = start.getTime() + g.durationMin * 60_000 < now.getTime();
        return !ended && p.year === today.year && p.month === today.month && p.day === today.day;
      }) ?? null
    );
  }, [data, now]);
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
