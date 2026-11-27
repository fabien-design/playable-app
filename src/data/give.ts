// Donations: 500 Points → $5 to a partner charity, always paid by a Sponsor. Never money for the Player.
import { asc, desc, eq } from "drizzle-orm";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { randomUUID } from "expo-crypto";

import { db } from "@/db/client";
import { charities, donations, players, pointsLedger, sponsors, type Charity, type Donation, type Sponsor } from "@/db/schema";
import { canGive, pickSponsor, remainingUsd, SPONSOR_FUNDS_MESSAGE } from "@/domain/donation";
import { DONATION, POINTS } from "@/domain/points";

// expo-crypto has no native module under jest; fall back to a random id there.
function uid(): string {
  return randomUUID() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export type { Charity, Donation };

export type GiveResult = { ok: true; donation: Donation; balance: number } | { ok: false; error: string };

/** Give $5: -500 Points, a Donation row and the Sponsor's tally in one transaction. Refusals change nothing. */
export function giveFive(playerId: string, charityId: string, now = new Date()): GiveResult {
  try {
    return db.transaction((tx) => {
      const charity = tx.select().from(charities).where(eq(charities.id, charityId)).get();
      if (!charity) throw new Error("This charity no longer exists.");
      const player = tx.select({ points: players.points }).from(players).where(eq(players.id, playerId)).get();
      if (!player) throw new Error("Unknown Player");
      const sponsorRows = tx.select().from(sponsors).orderBy(asc(sponsors.id)).all();
      const can = canGive(player.points, sponsorRows);
      if (!can.ok) throw new Error(can.message);
      const count = tx.select({ id: donations.id }).from(donations).all().length;
      const sponsor = pickSponsor(sponsorRows, count);
      if (!sponsor) throw new Error(SPONSOR_FUNDS_MESSAGE);
      const balance = player.points + POINTS.donation;
      tx.update(players).set({ points: balance }).where(eq(players.id, playerId)).run();
      tx.insert(pointsLedger)
        .values({ id: uid(), playerId, delta: POINTS.donation, reason: "donation", createdAt: now.toISOString() })
        .run();
      const donation: Donation = {
        id: uid(),
        playerId,
        charityId,
        points: DONATION.points,
        amountUsd: DONATION.usd,
        sponsorName: sponsor.name,
        sponsorId: sponsor.id,
        createdAt: now.toISOString(),
      };
      tx.insert(donations).values(donation).run();
      tx.update(sponsors)
        .set({ donatedUsd: sponsor.donatedUsd + DONATION.usd })
        .where(eq(sponsors.id, sponsor.id))
        .run();
      return { ok: true as const, donation, balance };
    });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export type SponsorWithRemaining = Sponsor & { remainingUsd: number };

export function getSponsors(): SponsorWithRemaining[] {
  return db.select().from(sponsors).orderBy(asc(sponsors.id)).all().map((s) => ({ ...s, remainingUsd: remainingUsd(s) }));
}

export function useSponsors(): SponsorWithRemaining[] {
  const { data } = useLiveQuery(db.select().from(sponsors).orderBy(asc(sponsors.id)));
  return data.map((s) => ({ ...s, remainingUsd: remainingUsd(s) }));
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
