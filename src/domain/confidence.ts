// Confidence of facts about a Venue (docs/DATA.md, "Confidence"). Pure functions.
import { HOURS_QUESTION, PICTOGRAM_KEYS, PICTOGRAMS, type FieldKey, type ObservationValue, type PictogramKey, type PictogramState } from "./catalog";
import { nyParts } from "./time";
import { fieldFitsVenue, type VenueFit } from "./questionFit";

export type ObservationSource = "player" | "manager" | "osm" | "city" | "demo" | "correction" | "ai";

export type ObservationInput = {
  field: FieldKey;
  value: ObservationValue;
  source: ObservationSource;
  playerId?: string | null;
  sourceName?: string | null;
  observedAt: string; // ISO, UTC
};

export const SOURCE_WEIGHT: Record<ObservationSource, number> = {
  manager: 1.2,
  player: 1.0,
  city: 0.9,
  osm: 0.6,
  demo: 0.6,
  correction: 1.0,
  ai: 0.8,
};

export const HALF_LIFE_DAYS = 90;
export const STATE_THRESHOLD = 0.45;
export const VERIFIED_WITHIN_DAYS = 180;
export const RECENT_PLAYERS_DAYS = 90;
export const CORRECTION_OVERRIDE_DAYS = 90;
const DAY_MS = 86_400_000;

export type FieldStatus = {
  /** Top value, or Unverified when evidence is missing, old or contradictory. */
  state: PictogramState;
  /** 0..1 = agreement × evidence. */
  confidence: number;
  /** A Player or manager agreed with the state within the last 180 days. */
  verified: boolean;
  /** A Yes nobody confirmed recently: show "Yes (estimated)", never as accessible. */
  estimated: boolean;
  /** Most recent Player/manager observation agreeing with the state, if verified. */
  lastConfirmedAt: string | null;
  /** Source carrying the most weight for the state (null when Unverified). */
  topSource: ObservationSource | null;
  /** sourceName of the heaviest agreeing observation of topSource, if any. */
  topSourceName: string | null;
  observationCount: number;
};

const ageDays = (iso: string, now: Date) => Math.max(0, (now.getTime() - new Date(iso).getTime()) / DAY_MS);
const weight = (o: ObservationInput, now: Date) => SOURCE_WEIGHT[o.source] * 0.5 ** (ageDays(o.observedAt, now) / HALF_LIFE_DAYS);
const isConfirmer = (o: ObservationInput) => o.source === "player" || o.source === "manager";

const UNVERIFIED = (count: number, confidence = 0): FieldStatus => ({
  state: "unverified",
  confidence,
  verified: false,
  estimated: false,
  lastConfirmedAt: null,
  topSource: null,
  topSourceName: null,
  observationCount: count,
});

/** Status of one field from its observations. */
export function computeStatus(observations: readonly ObservationInput[], now: Date): FieldStatus {
  if (observations.length === 0) return UNVERIFIED(0);

  const byValue = new Map<ObservationValue, number>();
  let total = 0;
  for (const o of observations) {
    const w = weight(o, now);
    byValue.set(o.value, (byValue.get(o.value) ?? 0) + w);
    total += w;
  }
  let top: ObservationValue = observations[0].value;
  let topWeight = -1;
  for (const [value, w] of byValue) {
    if (w > topWeight) {
      top = value;
      topWeight = w;
    }
  }

  const confidence = (topWeight / total) * (1 - Math.exp(-total));
  if (confidence < STATE_THRESHOLD) return UNVERIFIED(observations.length, confidence);

  const agreeing = observations.filter((o) => o.value === top);
  const confirmations = agreeing
    .filter((o) => isConfirmer(o) && ageDays(o.observedAt, now) <= VERIFIED_WITHIN_DAYS)
    .sort((a, b) => b.observedAt.localeCompare(a.observedAt));
  const verified = confirmations.length > 0;

  // ADR-0007: a recent Correction that disagrees with a state no Player confirmed makes it Unverified.
  const contradicted = observations.some(
    (o) => o.source === "correction" && o.value !== top && ageDays(o.observedAt, now) <= CORRECTION_OVERRIDE_DAYS,
  );
  if (!verified && contradicted) return UNVERIFIED(observations.length, Math.min(confidence, STATE_THRESHOLD - 0.01));

  const weightBySource = new Map<ObservationSource, number>();
  for (const o of agreeing) weightBySource.set(o.source, (weightBySource.get(o.source) ?? 0) + weight(o, now));
  const topSource = [...weightBySource.entries()].sort((a, b) => b[1] - a[1])[0][0];

  const named = agreeing
    .filter((o) => o.source === topSource && o.sourceName)
    .sort((a, b) => weight(b, now) - weight(a, now))[0];

  return {
    state: top,
    confidence,
    verified,
    estimated: top === "yes" && !verified,
    lastConfirmedAt: verified ? confirmations[0].observedAt : null,
    topSource,
    topSourceName: named?.sourceName ?? null,
    observationCount: observations.length,
  };
}

export type VenueConfidenceSummary = {
  pictograms: Record<PictogramKey, FieldStatus>;
  hours: FieldStatus;
  /** Mean confidence of the 12 pictograms + hours. */
  meanConfidence: number;
  /** ConfidenceBar filled segments, 0..5. */
  segments: number;
  /** Days since the most recent Player Confirmation of anything, or null. */
  lastConfirmedDaysAgo: number | null;
  /** Distinct Players who confirmed anything in the last 90 days. */
  playerCount: number;
};

/** Every field status of one Venue plus the ConfidenceBar numbers. */
export function venueConfidenceSummary(observations: readonly ObservationInput[], now: Date): VenueConfidenceSummary {
  const byField = new Map<FieldKey, ObservationInput[]>();
  for (const o of observations) {
    const list = byField.get(o.field);
    if (list) list.push(o);
    else byField.set(o.field, [o]);
  }

  const pictograms = {} as Record<PictogramKey, FieldStatus>;
  for (const k of PICTOGRAM_KEYS) pictograms[k] = computeStatus(byField.get(k) ?? [], now);
  const hours = computeStatus(byField.get("hours") ?? [], now);

  const all = [...PICTOGRAM_KEYS.map((k) => pictograms[k]), hours];
  const meanConfidence = all.reduce((s, f) => s + f.confidence, 0) / all.length;

  const byPlayers = observations.filter((o) => o.source === "player");
  const newest = byPlayers.reduce<number | null>((min, o) => {
    const a = ageDays(o.observedAt, now);
    return min === null || a < min ? a : min;
  }, null);
  const recentPlayers = new Set(
    byPlayers.filter((o) => o.playerId && ageDays(o.observedAt, now) <= RECENT_PLAYERS_DAYS).map((o) => o.playerId),
  );

  return {
    pictograms,
    hours,
    meanConfidence,
    segments: Math.round(5 * meanConfidence),
    lastConfirmedDaysAgo: newest === null ? null : Math.floor(newest),
    playerCount: recentPlayers.size,
  };
}

/** Wheelchair badge and "Accessible" chip: every required pictogram is a Player-confirmed Yes. */
export function meetsNeeds(pictograms: Record<PictogramKey, FieldStatus>, needs: readonly PictogramKey[]): boolean {
  return needs.length > 0 && needs.every((k) => pictograms[k].state === "yes" && pictograms[k].verified);
}

/** What "wheelchair accessible" means when the Player has no Accessibility profile. */
export const DEFAULT_ACCESSIBLE_NEEDS: readonly PictogramKey[] = ["path", "entrance", "surface"];

export function requiredNeeds(playerNeeds: readonly PictogramKey[]): readonly PictogramKey[] {
  return playerNeeds.length > 0 ? playerNeeds : DEFAULT_ACCESSIBLE_NEEDS;
}

// ---- Targeted questions ----

export const MAX_QUESTIONS = 3;
const EVENING_HOUR = 17;

/**
 * The fields to ask about after a Check-in, best first (at most 3).
 * priority = (1 − confidence) × judgeability², × 1.5 for the Player's Accessibility profile,
 * × 1.4 for lighting after 5 PM (New York).
 * When `venue` is given, questions that don't fit it are skipped (see fieldFitsVenue).
 */
export function pickQuestions(
  summary: VenueConfidenceSummary,
  needs: readonly PictogramKey[],
  now: Date,
  count = MAX_QUESTIONS,
  venue?: VenueFit,
): FieldKey[] {
  const evening = nyParts(now).hour >= EVENING_HOUR;
  const candidates: { field: FieldKey; priority: number; order: number }[] = [
    ...PICTOGRAMS.map((p, i) => ({ field: p.key as FieldKey, status: summary.pictograms[p.key], judge: p.judgeability, order: i })),
    { field: "hours" as FieldKey, status: summary.hours, judge: HOURS_QUESTION.judgeability, order: PICTOGRAMS.length },
  ].map(({ field, status, judge, order }) => {
    let priority = (1 - status.confidence) * judge * judge;
    if (field !== "hours" && needs.includes(field)) priority *= 1.5;
    if (field === "lighting" && evening) priority *= 1.4;
    return { field, priority, order };
  });
  return candidates
    .filter((c) => c.priority > 0.01 && (!venue || fieldFitsVenue(c.field, venue)))
    .sort((a, b) => b.priority - a.priority || a.order - b.order)
    .slice(0, count)
    .map((c) => c.field);
}
