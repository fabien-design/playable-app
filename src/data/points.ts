// Every Points change is a points_ledger row and updates players.points in the same transaction.
import { eq } from "drizzle-orm";
import { randomUUID } from "expo-crypto";

import { db } from "@/db/client";
import { players, pointsLedger, type PointsReason } from "@/db/schema";
import { applyPoints } from "@/domain/points";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Adds `delta` (negative for a Donation) inside `tx`. Throws if the balance would go negative. */
export function addPoints(tx: Tx, playerId: string, delta: number, reason: PointsReason, now = new Date()): number {
  const p = tx.select({ points: players.points }).from(players).where(eq(players.id, playerId)).get();
  if (!p) throw new Error("Unknown Player");
  const r = applyPoints(p.points, delta);
  if (!r.ok) throw new Error(r.error);
  tx.update(players).set({ points: r.balance }).where(eq(players.id, playerId)).run();
  tx.insert(pointsLedger).values({ id: randomUUID(), playerId, delta, reason, createdAt: now.toISOString() }).run();
  return r.balance;
}
