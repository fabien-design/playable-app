// Points and Check-in rules (docs/DATA.md, "Points" and "Targeted questions"). Pure.
import type { ObservationValue } from "./catalog";
import { nyParts } from "./time";

/** Points can only be turned into Donations, never into money for the Player. */
export const POINTS = { checkin: 20, answer: 10, donation: -500 } as const;
export const DONATION = { points: 500, usd: 5 } as const;
export const CHECKIN_COOLDOWN_MS = 3 * 3_600_000;

/** New balance after a change; refused if it would go negative. */
export function applyPoints(balance: number, delta: number): { ok: true; balance: number } | { ok: false; error: string } {
  const next = balance + delta;
  if (next < 0) return { ok: false, error: `Not enough Points: ${DONATION.points} needed for a $${DONATION.usd} Donation.` };
  return { ok: true, balance: next };
}

/** "460 / 500" toward the next $5. */
export function donationProgress(balance: number) {
  return { current: Math.min(balance, DONATION.points), target: DONATION.points, canGive: balance >= DONATION.points };
}

/** One Check-in per Player per Venue every 3 hours. */
export function canCheckIn(lastCheckinAt: string | null, now: Date): { ok: true } | { ok: false; minutesLeft: number } {
  if (!lastCheckinAt) return { ok: true };
  const left = new Date(lastCheckinAt).getTime() + CHECKIN_COOLDOWN_MS - now.getTime();
  return left <= 0 ? { ok: true } : { ok: false, minutesLeft: Math.ceil(left / 60_000) };
}

/** A one-tap answer becomes a `player` observation; "Not sure" (null) records nothing and earns nothing. */
export function answerToObservation(value: ObservationValue | null): ObservationValue | null {
  return value;
}

// ---- Goals (Give screen) ----

export const GOALS = { dailyCheckins: 1, monthlyAnswers: 10 } as const;
/** Demo number: what the community gave before this phone's Donations. */
export const COMMUNITY_DONATED_BASE_USD = 1240;

/** Check-ins today and answers this month (New York calendar), from the Points ledger. */
export function goalsProgress(ledger: readonly { reason: string; createdAt: string }[], now: Date) {
  const today = nyParts(now);
  let checkinsToday = 0;
  let answersThisMonth = 0;
  for (const row of ledger) {
    const p = nyParts(new Date(row.createdAt));
    if (row.reason === "checkin" && p.year === today.year && p.month === today.month && p.day === today.day) checkinsToday++;
    if (row.reason === "answer" && p.year === today.year && p.month === today.month) answersThisMonth++;
  }
  return {
    daily: { done: Math.min(checkinsToday, GOALS.dailyCheckins), target: GOALS.dailyCheckins },
    monthly: { done: Math.min(answersThisMonth, GOALS.monthlyAnswers), target: GOALS.monthlyAnswers },
  };
}
