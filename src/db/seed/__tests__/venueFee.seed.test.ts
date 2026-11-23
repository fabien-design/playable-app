import { buildSeed } from "../data";

const seed = buildSeed(new Date("2026-11-16T14:00:00Z"));
const venues = seed.venues as unknown as { name: string; accessType: string; fee: string }[];

describe("seed Venue fee", () => {
  it("gives every Venue a valid fee", () => {
    expect(venues.every((v) => ["free", "paid", "unknown"].includes(v.fee))).toBe(true);
  });

  it("makes every members-only Venue paid", () => {
    const members = venues.filter((v) => v.accessType === "members");
    expect(members.every((v) => v.fee === "paid")).toBe(true);
  });

  it("has no free members-only Venue", () => {
    expect(venues.some((v) => v.accessType === "members" && v.fee === "free")).toBe(false);
  });

  it("shows all three fees across the demo Venues", () => {
    const fees = new Set(venues.filter((v) => v.name.endsWith(" (demo)")).map((v) => v.fee));
    expect(fees.has("free")).toBe(true);
    expect(fees.has("paid")).toBe(true);
    expect(fees.has("unknown")).toBe(true);
  });

  it("has at least one free public Venue", () => {
    expect(venues.some((v) => v.accessType === "public" && v.fee === "free")).toBe(true);
  });
});
