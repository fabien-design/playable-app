import { DONATION } from "./points";

export type SponsorBudget = {
  id: string;
  name: string;
  donationBudgetUsd: number;
  donatedUsd: number;
};

export const SPONSOR_FUNDS_MESSAGE = "Donations are paused until a Sponsor adds funds. Your Points are kept.";

export type CanGive =
  | { ok: true }
  | { ok: false; reason: "points" | "sponsorFunds"; message: string };

export function remainingUsd(s: SponsorBudget): number {
  return s.donationBudgetUsd - s.donatedUsd;
}

/** Round-robin from donationCount % length, first Sponsor with enough funds left. */
export function pickSponsor(sponsors: readonly SponsorBudget[], donationCount: number): SponsorBudget | null {
  const n = sponsors.length;
  if (n === 0) return null;
  const start = ((donationCount % n) + n) % n;
  for (let i = 0; i < n; i++) {
    const s = sponsors[(start + i) % n];
    if (remainingUsd(s) >= DONATION.usd) return s;
  }
  return null;
}

export function canGive(balance: number, sponsors: readonly SponsorBudget[]): CanGive {
  if (balance < DONATION.points) {
    return {
      ok: false,
      reason: "points",
      message: `Not enough Points: ${DONATION.points} needed for a $${DONATION.usd} Donation.`,
    };
  }
  if (pickSponsor(sponsors, 0) === null) {
    return { ok: false, reason: "sponsorFunds", message: SPONSOR_FUNDS_MESSAGE };
  }
  return { ok: true };
}
