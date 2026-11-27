import { FREE_FEATURES, PREMIUM, PREMIUM_FEATURES, canUse, formatMonthlyEquivalent, formatPremiumPrice, isPremium } from "../premium";

describe("formatMonthlyEquivalent", () => {
  it("is the yearly price over 12 months, rounded down", () => {
    expect(formatMonthlyEquivalent()).toBe("$2.91/month");
  });
});

const free = { premiumSince: null };
const paid = { premiumSince: "2026-11-01T00:00:00Z" };

describe("premium constants", () => {
  it("price is 34.99 USD", () => {
    expect(PREMIUM.priceUsd === 34.99).toBe(true);
  });
  it("period is year", () => {
    expect(PREMIUM.period === "year").toBe(true);
  });
  it("formatPremiumPrice is exact", () => {
    expect(formatPremiumPrice() === "$34.99/year").toBe(true);
  });
});

describe("feature lists", () => {
  it("premium features are exactly the 5", () => {
    expect([...PREMIUM_FEATURES].sort().join(",") === ["noAds", "advancedFilters", "bookingHelp", "groupTools", "alerts"].sort().join(",")).toBe(true);
  });
  it("free features are exactly the 8", () => {
    expect([...FREE_FEATURES].sort().join(",") === ["map", "search", "pictograms", "accessibleChip", "groups", "checkin", "correction", "give"].sort().join(",")).toBe(true);
  });
  it("no feature is both free and premium", () => {
    const overlap = (FREE_FEATURES as readonly string[]).filter((f) => (PREMIUM_FEATURES as readonly string[]).includes(f));
    expect(overlap.length === 0).toBe(true);
  });
});

describe("isPremium", () => {
  it("false for null player", () => {
    expect(isPremium(null)).toBe(false);
  });
  it("false when premiumSince is null", () => {
    expect(isPremium(free)).toBe(false);
  });
  it("true when premiumSince is a string", () => {
    expect(isPremium(paid)).toBe(true);
  });
});

describe("canUse free features", () => {
  it.each([...FREE_FEATURES])("%s allowed for free Player", (f) => {
    expect(canUse(f, free)).toBe(true);
  });
  it.each([...FREE_FEATURES])("%s allowed for Premium Player", (f) => {
    expect(canUse(f, paid)).toBe(true);
  });
  it.each([...FREE_FEATURES])("%s allowed for null", (f) => {
    expect(canUse(f, null)).toBe(true);
  });
});

describe("canUse premium features", () => {
  it.each([...PREMIUM_FEATURES])("%s allowed for Premium Player", (f) => {
    expect(canUse(f, paid)).toBe(true);
  });
  it.each([...PREMIUM_FEATURES])("%s denied for free Player", (f) => {
    expect(canUse(f, free)).toBe(false);
  });
  it.each([...PREMIUM_FEATURES])("%s denied for null", (f) => {
    expect(canUse(f, null)).toBe(false);
  });
});
