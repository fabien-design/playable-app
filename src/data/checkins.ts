// Check-in and Targeted questions. Rules: src/domain/points.ts and pickQuestions in src/domain/confidence.ts.
import { and, desc, eq } from "drizzle-orm";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { randomUUID } from "expo-crypto";

import { db } from "@/db/client";
import { checkins, observations, players, venues, type Checkin } from "@/db/schema";
import type { FieldKey, ObservationValue } from "@/domain/catalog";
import { MAX_QUESTIONS, pickQuestions, venueConfidenceSummary } from "@/domain/confidence";
import { answerToObservation, canCheckIn, POINTS } from "@/domain/points";

import { addPoints } from "./points";

export type { Checkin };

export type StartResult =
  | { ok: true; checkinId: string; questions: FieldKey[]; balance: number }
  | { ok: false; error: string };

/** "I played here": +20 Points and up to 3 Targeted questions, at most once per Venue every 3 hours. */
export function startCheckin(playerId: string, venueId: string, now = new Date()): StartResult {
  return db.transaction((tx) => {
    const last = tx
      .select({ createdAt: checkins.createdAt })
      .from(checkins)
      .where(and(eq(checkins.playerId, playerId), eq(checkins.venueId, venueId)))
      .orderBy(desc(checkins.createdAt))
      .get();
    const gate = canCheckIn(last?.createdAt ?? null, now);
    if (!gate.ok) {
      const wait = gate.minutesLeft >= 60 ? `${Math.ceil(gate.minutesLeft / 60)} h` : `${gate.minutesLeft} min`;
      return { ok: false as const, error: `You already checked in here recently. Come back in about ${wait} for your next Check-in.` };
    }

    const player = tx.select({ needs: players.needs }).from(players).where(eq(players.id, playerId)).get();
    const obs = tx.select().from(observations).where(eq(observations.venueId, venueId)).all();
    const venue = tx.select({ sports: venues.sports, indoor: venues.indoor }).from(venues).where(eq(venues.id, venueId)).get();
    const questions = pickQuestions(venueConfidenceSummary(obs, now), player?.needs ?? [], now, MAX_QUESTIONS, venue);

    const checkinId = randomUUID();
    tx.insert(checkins).values({ id: checkinId, playerId, venueId, askedFields: questions, answeredFields: [], createdAt: now.toISOString() }).run();
    const balance = addPoints(tx, playerId, POINTS.checkin, "checkin", now);
    return { ok: true as const, checkinId, questions, balance };
  });
}

export type AnswerResult = { ok: true; earned: number; balance: number } | { ok: false; error: string };

/** One answer: a `player` observation and +10 Points, except "Not sure" (null). Each field once. */
export function answerQuestion(checkinId: string, field: FieldKey, value: ObservationValue | null, now = new Date()): AnswerResult {
  return db.transaction((tx) => {
    const c = tx.select().from(checkins).where(eq(checkins.id, checkinId)).get();
    if (!c) return { ok: false as const, error: "This Check-in no longer exists." };
    if (!c.askedFields.includes(field)) return { ok: false as const, error: "This question wasn't asked." };
    if (c.answeredFields.includes(field)) return { ok: false as const, error: "Already answered." };

    tx.update(checkins).set({ answeredFields: [...c.answeredFields, field] }).where(eq(checkins.id, checkinId)).run();
    const observed = answerToObservation(value);
    const current = tx.select({ points: players.points }).from(players).where(eq(players.id, c.playerId)).get();
    if (!observed) return { ok: true as const, earned: 0, balance: current?.points ?? 0 };

    tx.insert(observations)
      .values({ id: randomUUID(), venueId: c.venueId, field, value: observed, source: "player", playerId: c.playerId, checkinId, observedAt: now.toISOString() })
      .run();
    const balance = addPoints(tx, c.playerId, POINTS.answer, "answer", now);
    return { ok: true as const, earned: POINTS.answer, balance };
  });
}

/** One Check-in, live (for the modal). */
export function useCheckin(checkinId: string): Checkin | null {
  const { data } = useLiveQuery(db.select().from(checkins).where(eq(checkins.id, checkinId)), [checkinId]);
  return data[0] ?? null;
}
