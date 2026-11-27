/** @jest-environment node */
import { asc, eq } from "drizzle-orm";
import { drizzle, type SQLJsDatabase } from "drizzle-orm/sql-js";
import { migrate } from "drizzle-orm/sql-js/migrator";
import initSqlJs from "sql.js";

import { giveFive } from "@/data/give";
import { setPremium } from "@/data/premium";
import { getAffiliateOffer, getFeaturedFor, getSponsoredCard } from "@/data/sponsored";
import * as schema from "@/db/schema";
import { seedDatabase } from "@/db/seed";
import { SPONSOR_FUNDS_MESSAGE } from "@/domain/donation";
import { isPremium } from "@/domain/premium";

jest.mock("@/db/client", () => {
  const holder: { db: unknown } = { db: {} };
  return {
    get db() {
      return holder.db;
    },
    __set: (d: unknown) => {
      holder.db = d;
    },
  };
});

const NOW = new Date("2026-11-16T14:00:00Z");
const ALEX = "player_alex";

let db: SQLJsDatabase<typeof schema>;
beforeEach(async () => {
  const SQL = await initSqlJs();
  db = drizzle(new SQL.Database(), { schema });
  migrate(db, { migrationsFolder: "src/db/migrations" });
  seedDatabase(db as never, NOW);
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require("@/db/client").__set(db);
});

const setPoints = (n: number) => db.update(schema.players).set({ points: n }).where(eq(schema.players.id, ALEX)).run();
const points = () => db.select().from(schema.players).where(eq(schema.players.id, ALEX)).get()!.points;
const sponsorRows = () => db.select().from(schema.sponsors).orderBy(asc(schema.sponsors.id)).all();
const donationRows = () => db.select().from(schema.donations).all();
const charityId = () => db.select().from(schema.charities).all()[0].id;
const exhaust = (id: string) =>
  db.update(schema.sponsors).set({ donatedUsd: 1_000_000 }).where(eq(schema.sponsors.id, id)).run();
let t = 0;
const give = () => giveFive(ALEX, charityId(), new Date(NOW.getTime() + 1000 * t++));

describe("setPremium", () => {
  it("on sets premiumSince to an ISO string", () => {
    setPremium(ALEX, true, NOW);
    const row = db.select().from(schema.players).where(eq(schema.players.id, ALEX)).get()!;
    expect(row.premiumSince).toBe(NOW.toISOString());
  });
  it("off sets premiumSince to null", () => {
    setPremium(ALEX, true, NOW);
    setPremium(ALEX, false, NOW);
    const row = db.select().from(schema.players).where(eq(schema.players.id, ALEX)).get()!;
    expect(row.premiumSince).toBeNull();
  });
  it("isPremium agrees with the row after on and off", () => {
    const row = () => db.select().from(schema.players).where(eq(schema.players.id, ALEX)).get()!;
    setPremium(ALEX, true, NOW);
    expect(isPremium(row())).toBe(true);
    setPremium(ALEX, false, NOW);
    expect(isPremium(row())).toBe(false);
  });
});

describe("giveFive", () => {
  it("debits 500 Points", () => {
    setPoints(1000);
    const r = give();
    expect(r.ok).toBe(true);
    expect(points()).toBe(500);
  });
  it("writes a donation row naming a real Sponsor by id and name", () => {
    setPoints(1000);
    give();
    const d = donationRows().find((x) => x.playerId === ALEX && x.createdAt >= NOW.toISOString())!;
    const s = sponsorRows().find((x) => x.id === d.sponsorId);
    expect(s).toBeDefined();
    expect(d.sponsorName).toBe(s!.name);
  });
  it("adds $5 to that Sponsor only", () => {
    setPoints(1000);
    const before = sponsorRows();
    give();
    const d = donationRows().find((x) => x.sponsorId)!;
    const after = sponsorRows();
    expect(after.every((a, i) => a.donatedUsd === before[i].donatedUsd + (a.id === d.sponsorId ? 5 : 0))).toBe(true);
  });
  it("rotates Sponsors in id order on consecutive donations", () => {
    setPoints(5000);
    const n = sponsorRows().length;
    const start = donationRows().length;
    const ids = sponsorRows().map((s) => s.id);
    for (let i = 0; i < n; i++) give();
    const used = donationRows().slice(start).map((d) => d.sponsorId);
    const expected = Array.from({ length: n }, (_, i) => ids[(start + i) % n]);
    expect(used).toEqual(expected);
  });
  it("skips an exhausted Sponsor", () => {
    setPoints(5000);
    const first = sponsorRows()[donationRows().length % sponsorRows().length];
    exhaust(first.id);
    give();
    const d = donationRows().find((x) => x.sponsorId)!;
    expect(d.sponsorId).not.toBe(first.id);
  });
  it("refuses with SPONSOR_FUNDS_MESSAGE when all Sponsors are exhausted", () => {
    setPoints(1000);
    sponsorRows().forEach((s) => exhaust(s.id));
    const sBefore = sponsorRows();
    const dBefore = donationRows().length;
    const r = give();
    expect(r.ok === false && r.error === SPONSOR_FUNDS_MESSAGE).toBe(true);
    expect(points()).toBe(1000);
    expect(donationRows().length).toBe(dBefore);
    expect(sponsorRows()).toEqual(sBefore);
  });
  it("refuses under 500 Points with the Points message and changes nothing", () => {
    setPoints(499);
    const sBefore = sponsorRows();
    const dBefore = donationRows().length;
    const r = give();
    expect(r.ok === false && r.error.includes("Not enough Points") && r.error !== SPONSOR_FUNDS_MESSAGE).toBe(true);
    expect(points()).toBe(499);
    expect(donationRows().length).toBe(dBefore);
    expect(sponsorRows()).toEqual(sBefore);
  });
});

describe("sponsored getters", () => {
  it("getFeaturedFor returns the seeded listing when its venue is listed", () => {
    const seeded = db.select().from(schema.featuredListings).all()[0];
    const f = getFeaturedFor(["nowhere", seeded.venueId]);
    expect(f?.label).toBe(seeded.label);
  });
  it("getFeaturedFor returns null when no venue matches", () => {
    expect(getFeaturedFor(["nowhere"])).toBeNull();
  });
  it("getSponsoredCard returns the basketball card for basketball", () => {
    expect(getSponsoredCard("basketball")?.sport).toBe("basketball");
  });
  it("getSponsoredCard returns the generic card for an unknown sport", () => {
    const c = getSponsoredCard("curling-on-mars");
    expect(c !== null && c.sport === null).toBe(true);
  });
  it("getAffiliateOffer returns null for a sport with no offer", () => {
    expect(getAffiliateOffer("curling-on-mars")).toBeNull();
  });
  it("getAffiliateOffer returns the offer for a sport that has one", () => {
    expect(getAffiliateOffer("basketball")?.sport).toBe("basketball");
  });
});
