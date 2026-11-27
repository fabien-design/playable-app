/**
 * @jest-environment node
 */
import { eq } from "drizzle-orm";
import { drizzle, type SQLJsDatabase } from "drizzle-orm/sql-js";
import { migrate } from "drizzle-orm/sql-js/migrator";
import initSqlJs from "sql.js";

import * as schema from "../../schema";
import { ensureSeeded, resetDemo } from "../index";

const NOW = new Date("2026-11-16T14:00:00Z");
let db: SQLJsDatabase<typeof schema>;

beforeEach(async () => {
  const SQL = await initSqlJs();
  db = drizzle(new SQL.Database(), { schema });
  migrate(db, { migrationsFolder: "src/db/migrations" });
  ensureSeeded(db, NOW);
});

const sponsors = () => db.select().from(schema.sponsors).all();
const featured = () => db.select().from(schema.featuredListings).all();
const cards = () => db.select().from(schema.sponsoredCards).all();
const offers = () => db.select().from(schema.affiliateOffers).all();
const sponsorIds = () => new Set(sponsors().map((s) => s.id));

describe("economy seed: sponsors", () => {
  it("seeds exactly 3 sponsors", () => {
    expect(sponsors().length).toBe(3);
  });

  it("has one sponsor of each kind", () => {
    expect(sponsors().map((s) => s.kind).sort()).toEqual(["adaptive", "equipment", "health"]);
  });

  it("names every sponsor with the (example) suffix", () => {
    expect(sponsors().every((s) => s.name.endsWith("(example)"))).toBe(true);
  });

  it("gives every sponsor a positive budget that is a multiple of 5", () => {
    expect(sponsors().every((s) => s.donationBudgetUsd > 0 && s.donationBudgetUsd % 5 === 0)).toBe(true);
  });

  it("starts every sponsor with nothing donated", () => {
    expect(sponsors().every((s) => s.donatedUsd === 0)).toBe(true);
  });
});

describe("economy seed: featured listings", () => {
  it("seeds 1 or 2 featured listings", () => {
    expect([1, 2]).toContain(featured().length);
  });

  it("points every featured listing at an existing venue", () => {
    const ids = new Set(db.select().from(schema.venues).all().map((v) => v.id));
    expect(featured().every((f) => ids.has(f.venueId))).toBe(true);
  });

  it("never features a fictional (demo) venue", () => {
    const byId = new Map(db.select().from(schema.venues).all().map((v) => [v.id, v.name]));
    expect(featured().every((f) => !(byId.get(f.venueId) ?? "(demo)").endsWith("(demo)"))).toBe(true);
  });

  it("points every featured listing at an existing sponsor", () => {
    const ids = sponsorIds();
    expect(featured().every((f) => ids.has(f.sponsorId))).toBe(true);
  });

  it("gives every featured listing a non-empty label", () => {
    expect(featured().every((f) => f.label.trim().length > 0)).toBe(true);
  });
});

describe("economy seed: sponsored cards", () => {
  it("has exactly one generic card", () => {
    expect(cards().filter((c) => c.sport === null).length).toBe(1);
  });

  it("has at least one basketball card", () => {
    expect(cards().some((c) => c.sport === "basketball")).toBe(true);
  });

  it("points every card at an existing sponsor", () => {
    const ids = sponsorIds();
    expect(cards().every((c) => ids.has(c.sponsorId))).toBe(true);
  });
});

describe("economy seed: affiliate offers", () => {
  it("has at least one basketball offer", () => {
    expect(offers().some((o) => o.sport === "basketball")).toBe(true);
  });

  it("names every shop with the (example) suffix", () => {
    expect(offers().every((o) => o.shop.endsWith("(example)"))).toBe(true);
  });
});

describe("economy seed: players and reset", () => {
  it("seeds all players as free (premiumSince null)", () => {
    const players = db.select().from(schema.players).all();
    expect(players.length > 0 && players.every((p) => p.premiumSince === null)).toBe(true);
  });

  it("resetDemo clears premiumSince for all players", () => {
    db.update(schema.players).set({ premiumSince: NOW.toISOString() }).where(eq(schema.players.id, "player_alex")).run();
    resetDemo(db, NOW);
    expect(db.select().from(schema.players).all().every((p) => p.premiumSince === null)).toBe(true);
  });

  it("resetDemo restores donatedUsd to 0 for all sponsors", () => {
    const first = sponsors()[0];
    db.update(schema.sponsors).set({ donatedUsd: 15 }).where(eq(schema.sponsors.id, first.id)).run();
    resetDemo(db, NOW);
    expect(sponsors().every((s) => s.donatedUsd === 0)).toBe(true);
  });

  it("resetDemo restores the original sponsor budgets", () => {
    const before = new Map(sponsors().map((s) => [s.id, s.donationBudgetUsd]));
    const first = sponsors()[0];
    db.update(schema.sponsors).set({ donationBudgetUsd: 1 }).where(eq(schema.sponsors.id, first.id)).run();
    resetDemo(db, NOW);
    expect(sponsors().every((s) => before.get(s.id) === s.donationBudgetUsd)).toBe(true);
  });
});
