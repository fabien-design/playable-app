// Filter and rank Venues for a search (docs/DATA.md, "Filter and rank"). Pure.
// Required accessibility: No and Unverified always exclude. The profile re-ranks without excluding.
import { getPictogram, type PictogramKey, type PictogramState, type SportKey } from "./catalog";
import type { FieldStatus, VenueConfidenceSummary } from "./confidence";
import { formatMiles, haversineMi, type LatLng } from "./distance";
import { closesAt, formatTime, isOpenAt, isOpenAfter, type Schedule } from "./hours";
import { searchDate, searchInstant, type SearchFilters } from "./search";
import { nyParts } from "./time";
import { HOURS_DOUBT_TEXT, hoursMayBeWrong } from "./venueText";

export const DEFAULT_MAX_DISTANCE_MI = 6;
const DAY_MS = 86_400_000;

export type RankableVenue = {
  id: string;
  name: string;
  sports: readonly SportKey[];
  lat: number;
  lng: number;
  accessType: "public" | "booking" | "members";
  indoor: boolean;
  schedule: Schedule;
  summary: VenueConfidenceSummary;
  /** Upcoming, not cancelled Groups at this Venue. */
  groups: readonly { startsAt: string; beginnerFriendly: boolean; adaptive: boolean }[];
};

export type RankContext = { origin: LatLng; needs: readonly PictogramKey[]; now: Date };

export type RankedResult = {
  venueId: string;
  rank: number;
  score: number;
  distanceMi: number;
  /** Most useful first; the UI shows the top 3. */
  reasons: string[];
  warnings: string[];
  /** The search's required pictograms with their state (never Unverified: those are excluded). */
  required: { key: PictogramKey; state: PictogramState; estimated: boolean }[];
};

const daysAgo = (iso: string, now: Date) => Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / DAY_MS));
const agoText = (d: number) => (d === 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`);

function confirmedText(label: string, s: FieldStatus, now: Date): string {
  return s.lastConfirmedAt ? `${label} confirmed by players ${agoText(daysAgo(s.lastConfirmedAt, now))}` : `${label} confirmed`;
}

/** Groups that count for this search: on the searched day if one was asked, else in the next 7 days. */
function relevantGroups(v: RankableVenue, f: SearchFilters, now: Date) {
  const target = f.day ? searchDate(now, f.day) : null;
  return v.groups.filter((g) => {
    const start = new Date(g.startsAt);
    if (start.getTime() < now.getTime()) return false;
    if (f.beginnerFriendly && !g.beginnerFriendly) return false;
    if (f.adaptive && !g.adaptive) return false;
    if (target) {
      const p = nyParts(start);
      return p.year === target.year && p.month === target.month && p.day === target.day;
    }
    return start.getTime() - now.getTime() <= 7 * DAY_MS;
  });
}

/** Open at some point on the New York day of `at`? Null if unknown. */
function isOpenOnDay(s: Schedule, at: Date): boolean | null {
  if (s.kind === "unknown") return null;
  if (s.kind === "always") return true;
  return s.days[nyParts(at).weekday].length > 0;
}

type Scored = Omit<RankedResult, "rank">;

function scoreVenue(v: RankableVenue, f: SearchFilters, ctx: RankContext): Scored | null {
  const { now } = ctx;
  const p = v.summary.pictograms;
  // prio 2: what the Player asked for; 1: their Accessibility profile; 0: everything else (distance…).
  const reasons: { text: string; points: number; prio: number }[] = [];
  const warnings: string[] = [];
  let score = 0;

  // ---- Hard filters ----
  if (f.sports.length > 0 && !f.sports.some((s) => v.sports.includes(s))) return null;
  const distanceMi = haversineMi(ctx.origin, { lat: v.lat, lng: v.lng });
  if (distanceMi > (f.maxDistanceMi ?? DEFAULT_MAX_DISTANCE_MI)) return null;
  if (f.freeOnly && v.accessType !== "public") return null;
  if (f.indoor !== undefined && v.indoor !== f.indoor) return null;

  const required = f.accessibility.map((key) => ({ key, status: p[key] }));
  if (required.some((r) => r.status.state === "no" || r.status.state === "unverified")) return null;

  if (f.lit && p.lighting.state === "no") return null;

  // Opening hours: a known closed schedule excludes, unknown is kept with a warning.
  if (f.openAfter || f.openNow || f.day) {
    const at = f.openNow ? now : searchInstant(now, f);
    const open = f.openNow
      ? isOpenAt(v.schedule, now)
      : f.openAfter
        ? isOpenAfter(v.schedule, at, f.openAfter)
        : isOpenOnDay(v.schedule, at);
    if (open === false) return null;
    if (open === null) warnings.push("Hours unknown");
    else {
      score += 8;
      const end = closesAt(v.schedule, at);
      reasons.push({ text: v.schedule.kind === "always" ? "Open 24/7" : end !== null ? `Open till ${formatTime(end)}` : "Open", points: 8, prio: 2 });
    }
  }
  if (hoursMayBeWrong(v.summary.hours)) warnings.push(HOURS_DOUBT_TEXT);

  // ---- Score ----
  const distancePoints = 30 * Math.exp(-distanceMi / 2);
  score += distancePoints;
  reasons.push({ text: `${formatMiles(distanceMi)} away`, points: distancePoints, prio: 0 });

  if (f.lit) {
    const l = p.lighting;
    if (l.state === "yes") {
      const pts = l.verified ? 15 : 9;
      score += pts;
      reasons.push({ text: l.verified ? confirmedText("Lighting", l, now) : "Lighting estimated", points: pts, prio: 2 });
      if (!l.verified) warnings.push("Lighting: estimated, not confirmed by players");
    } else if (l.state === "partial") warnings.push("Lighting: Partial");
    else warnings.push("Lighting not verified");
  }

  for (const { key, status } of required) {
    const label = getPictogram(key).label;
    if (status.state === "yes") {
      const pts = status.verified ? 8 : 4;
      score += pts;
      reasons.push({ text: status.verified ? confirmedText(label, status, now) : `${label} estimated`, points: pts, prio: 2 });
      if (!status.verified) warnings.push(`${label}: estimated, not confirmed by players`);
    } else if (status.state === "partial") {
      score += 1;
      warnings.push(`${label}: Partial`);
    }
  }

  // The Accessibility profile re-ranks without excluding.
  for (const key of ctx.needs) {
    if (f.accessibility.includes(key)) continue;
    const s = p[key];
    const label = getPictogram(key).label;
    if (s.state === "yes") {
      const pts = s.verified ? 5 : 2.5;
      score += pts;
      reasons.push({ text: s.verified ? confirmedText(label, s, now) : `${label} estimated`, points: pts, prio: 1 });
    } else if (s.state === "partial") {
      score += 1;
      warnings.push(`${label}: Partial`);
    } else if (s.state === "no") {
      score -= 12;
      warnings.push(`${label}: No`);
    } else {
      score -= 2;
      warnings.push(`${label} not verified`);
    }
  }

  const groups = relevantGroups(v, f, now);
  if (groups.length > 0) {
    const pts = f.wantsGroup ? 10 : 3;
    score += pts;
    reasons.push({ text: `${groups.length} upcoming ${groups.length === 1 ? "Group" : "Groups"}`, points: pts, prio: f.wantsGroup ? 2 : 0 });
  } else if (f.wantsGroup) {
    warnings.push("No upcoming Group yet");
  }

  if (f.freeOnly) reasons.push({ text: "Free", points: 0.5, prio: 2 });
  score += 10 * v.summary.meanConfidence;

  return {
    venueId: v.id,
    score: Math.max(0, Math.min(100, Math.round(score))),
    distanceMi,
    reasons: reasons.sort((a, b) => b.prio - a.prio || b.points - a.points).map((r) => r.text),
    warnings,
    required: required.map(({ key, status }) => ({ key, state: status.state, estimated: status.estimated })),
  };
}

/** Matching Venues, best first, numbered from 1. */
export function rankVenues(venues: readonly RankableVenue[], filters: SearchFilters, ctx: RankContext): RankedResult[] {
  return venues
    .map((v) => scoreVenue(v, filters, ctx))
    .filter((r): r is Scored => r !== null)
    .sort((a, b) => b.score - a.score || a.distanceMi - b.distanceMi)
    .map((r, i) => ({ ...r, rank: i + 1 }));
}
