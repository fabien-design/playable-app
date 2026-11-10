// Corrections: stored with their `correction` observations in one transaction. No Points (no farming).
import { eq } from "drizzle-orm";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { randomUUID } from "expo-crypto";

import { db } from "@/db/client";
import { corrections, observations } from "@/db/schema";
import { correctionObservations, validateCorrection, type CorrectionInput } from "@/domain/corrections";

export function submitCorrection(playerId: string, venueId: string, input: CorrectionInput, now = new Date()): { ok: true } | { ok: false; errors: string[] } {
  const errors = validateCorrection(input);
  if (errors.length) return { ok: false, errors };
  const at = now.toISOString();
  const id = randomUUID();
  db.transaction((tx) => {
    tx.insert(corrections)
      .values({
        id,
        playerId,
        venueId,
        kind: input.kind,
        field: input.kind === "accessibility" ? (input.field ?? null) : input.kind === "hours" ? "hours" : null,
        proposedValue: input.proposedValue ?? null,
        note: input.note?.trim() || null,
        createdAt: at,
      })
      .run();
    for (const o of correctionObservations(input)) {
      tx.insert(observations).values({ id: randomUUID(), venueId, field: o.field, value: o.value, source: "correction", playerId, checkinId: null, observedAt: at }).run();
    }
  });
  return { ok: true };
}

/** A Venue's Corrections, live (for the "Reported out of date" banner). */
export function useVenueCorrections(venueId: string) {
  const { data } = useLiveQuery(
    db.select({ kind: corrections.kind, createdAt: corrections.createdAt }).from(corrections).where(eq(corrections.venueId, venueId)),
    [venueId],
  );
  return data;
}
