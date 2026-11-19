// Donations: 500 Points → $5 to a partner charity, always paid by a Sponsor. Never money for the Player.
import { desc, eq } from "drizzle-orm";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { randomUUID } from "expo-crypto";

import { db } from "@/db/client";
import { charities, donations, pointsLedger, type Charity, type Donation } from "@/db/schema";
import { SPONSORS } from "@/db/seed/charities";
import { DONATION, POINTS } from "@/domain/points";

import { addPoints } from "./points";

export type { Charity, Donation };

export type GiveResult = { ok: true; donation: Donation; balance: number } | { ok: false; error: string };

/** Give $5: −500 Points and a Donation row in one transaction. Refused below 500 Points. */
export function giveFive(playerId: string, charityId: string, now = new Date()): GiveResult {
  try {
    return db.transaction((tx) => {
      const charity = tx.select().from(charities).where(eq(charities.id, charityId)).get();
      if (!charity) throw new Error("This charity no longer exists.");
      const balance = addPoints(tx, playerId, POINTS.donation, "donation", now);
      const count = tx.select({ id: donations.id }).from(donations).all().length;
      const donation: Donation = {
        id: randomUUID(),
        playerId,
        charityId,
        points: DONATION.points,
        amountUsd: DONATION.usd,
        sponsorName: SPONSORS[count % SPONSORS.length],
        sponsorId: null,
        createdAt: now.toISOString(),
      };
      tx.insert(donations).values(donation).run();
      return { ok: true as const, donation, balance };
    });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export function useCharities(): Charity[] {
  return useLiveQuery(db.select().from(charities)).data;
}

/** The Player's Donations, newest first. */
export function useDonations(playerId: string | null): Donation[] {
  return useLiveQuery(
    db.select().from(donations).where(eq(donations.playerId, playerId ?? "")).orderBy(desc(donations.createdAt)),
    [playerId],
  ).data;
}

/** The Player's Points history, newest first (daily and monthly goals). */
export function useLedger(playerId: string | null) {
  return useLiveQuery(
    db.select().from(pointsLedger).where(eq(pointsLedger.playerId, playerId ?? "")).orderBy(desc(pointsLedger.createdAt)),
    [playerId],
  ).data;
}

/** Everyone's Donations on this phone, in dollars (added to the demo community number). */
export function useDonatedOnPhoneUsd(): number {
  const rows = useLiveQuery(db.select({ usd: donations.amountUsd }).from(donations)).data;
  return rows.reduce((s, r) => s + r.usd, 0);
}
