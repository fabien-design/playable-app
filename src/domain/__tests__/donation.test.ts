import { canGive, pickSponsor, remainingUsd, SPONSOR_FUNDS_MESSAGE, SponsorBudget } from "../donation";

const sp = (id: string, budget: number, donated: number): SponsorBudget => ({
  id,
  name: id,
  donationBudgetUsd: budget,
  donatedUsd: donated,
});

describe("remainingUsd", () => {
  it("is budget minus donated", () => {
    expect(remainingUsd(sp("a", 100, 35)) === 65).toBe(true);
  });
});

describe("pickSponsor", () => {
  const three = [sp("a", 100, 0), sp("b", 100, 0), sp("c", 100, 0)];

  it("returns null for an empty list", () => {
    expect(pickSponsor([], 0) === null).toBe(true);
  });
  it("picks the first Sponsor at count 0", () => {
    expect(pickSponsor(three, 0)?.id === "a").toBe(true);
  });
  it("picks the second Sponsor at count 1", () => {
    expect(pickSponsor(three, 1)?.id === "b").toBe(true);
  });
  it("wraps around with the modulo", () => {
    expect(pickSponsor(three, 4)?.id === "b").toBe(true);
  });
  it("skips an exhausted Sponsor and takes the next in order", () => {
    const list = [sp("a", 100, 0), sp("b", 100, 98), sp("c", 100, 0)];
    expect(pickSponsor(list, 1)?.id === "c").toBe(true);
  });
  it("goes round past the end back to the start when skipping", () => {
    const list = [sp("a", 100, 0), sp("b", 100, 0), sp("c", 100, 98)];
    expect(pickSponsor(list, 2)?.id === "a").toBe(true);
  });
  it("accepts a Sponsor with exactly $5 remaining", () => {
    expect(pickSponsor([sp("a", 100, 95)], 0)?.id === "a").toBe(true);
  });
  it("rejects a Sponsor with $4 remaining", () => {
    expect(pickSponsor([sp("a", 100, 96)], 0) === null).toBe(true);
  });
  it("returns null when every Sponsor is exhausted", () => {
    expect(pickSponsor([sp("a", 10, 8), sp("b", 10, 10)], 3) === null).toBe(true);
  });
});

describe("canGive", () => {
  const funded = [sp("a", 100, 0)];
  const empty = [sp("a", 100, 100)];

  it("exposes the exact Sponsor funds message", () => {
    expect(
      SPONSOR_FUNDS_MESSAGE === "Donations are paused until a Sponsor adds funds. Your Points are kept.",
    ).toBe(true);
  });
  it("refuses under 500 Points with reason points", () => {
    const r = canGive(499, funded);
    expect(!r.ok && r.reason === "points").toBe(true);
  });
  it("uses the exact Points message", () => {
    const r = canGive(499, funded);
    expect(!r.ok && r.message === "Not enough Points: 500 needed for a $5 Donation.").toBe(true);
  });
  it("checks Points first even when Sponsors are empty", () => {
    const r = canGive(0, empty);
    expect(!r.ok && r.reason === "points").toBe(true);
  });
  it("refuses with sponsorFunds when Points suffice but no Sponsor has $5", () => {
    const r = canGive(500, empty);
    expect(!r.ok && r.reason === "sponsorFunds").toBe(true);
  });
  it("uses SPONSOR_FUNDS_MESSAGE for sponsorFunds", () => {
    const r = canGive(900, []);
    expect(!r.ok && r.message === SPONSOR_FUNDS_MESSAGE).toBe(true);
  });
  it("accepts exactly 500 Points", () => {
    expect(canGive(500, funded).ok === true).toBe(true);
  });
  it("accepts exactly $5 remaining", () => {
    expect(canGive(500, [sp("a", 100, 95)]).ok === true).toBe(true);
  });
  it("refuses $4 remaining", () => {
    const r = canGive(500, [sp("a", 100, 96)]);
    expect(!r.ok && r.reason === "sponsorFunds").toBe(true);
  });
});
