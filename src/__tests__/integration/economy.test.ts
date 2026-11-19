/** @jest-environment node */
import { asc, eq } from "drizzle-orm";
import { drizzle, type SQLJsDatabase } from "drizzle-orm/sql-js";
import { migrate } from "drizzle-orm/sql-js/migrator";
import initSqlJs from "sql.js";

import { resetDemo } from "@/data/demo";
import { giveFive } from "@/data/give";
import { startGroupSeries } from "@/data/groups";
import { setPremium } from "@/data/premium";
import { getFeaturedFor, getSponsoredCard } from "@/data/sponsored";
import * as schema from "@/db/schema";
import { seedDatabase } from "@/db/seed";
import { applyAdvancedFilters, EMPTY_ADVANCED_FILTERS, type FilterableVenue } from "@/domain/advancedFilters";
import { DEFAULT_ACCESSIBLE_NEEDS, meetsNeeds, venueConfidenceSummary } from "@/domain/confidence";
import { SPONSOR_FUNDS_MESSAGE } from "@/domain/donation";
import { parseHours } from "@/domain/hours";
import { rankVenues, type RankableVenue } from "@/domain/ranking";
import { composeResults } from "@/domain/sponsored";
import { nyParts } from "@/domain/time";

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

let mockUidN = 0;
jest.mock("expo-crypto", () => ({ randomUUID: () => `id-${++mockUidN}-${Math.random().toString(36).slice(2)}` }));

const NOW = new Date("2026-11-16T14:00:00Z");
const ALEX = "player_alex";
const NEEDS = DEFAULT_ACCESSIBLE_NEEDS;

let db: SQLJsDatabase<typeof schema>;
beforeEach(async () => {
  const SQL = await initSqlJs();
  db = drizzle(new SQL.Database(), { schema });
  migrate(db, { migrationsFolder: "src/db/migrations" });
  seedDatabase(db as never, NOW);
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require("@/db/client").__set(db);
});

const alex = () => db.select().from(schema.players).where(eq(schema.players.id, ALEX)).get()!;
const sponsorRows = () => db.select().from(schema.sponsors).orderBy(asc(schema.sponsors.id)).all();
const venueRows = () => db.select().from(schema.venues).all();
const allObs = () => db.select().from(schema.observations).all();
const summaryOf = (id: string) => venueConfidenceSummary(allObs().filter((o) => o.venueId === id), NOW);

const rankable = (): RankableVenue[] =>
  venueRows().map((v) => ({
    id: v.id,
    name: v.name,
    sports: v.sports,
    lat: v.lat,
    lng: v.lng,
    accessType: v.accessType,
    indoor: v.indoor,
    schedule: parseHours(v.openingHours),
    summary: summaryOf(v.id),
    groups: [],
  }));

const filterable = (): FilterableVenue[] =>
  venueRows().map((v) => ({
    id: v.id,
    indoor: v.indoor,
    surfaceLabel: v.surfaceLabel,
    schedule: parseHours(v.openingHours),
    pictograms: summaryOf(v.id).pictograms,
  }));

const rankedList = () => {
  const res = rankVenues(rankable(), { sports: ["basketball"], accessibility: [], maxDistanceMi: 50 }, {
    origin: { lat: 42.3555, lng: -71.0605 },
    needs: NEEDS,
    now: NOW,
  });
  return res.map((r) => ({ id: r.venueId }));
};

describe("economy end to end", () => {
  it("free Player: every Pictogram state is still computed for every Venue", () => {
    const keys = ["path", "entrance", "surface", "lighting"] as const;
    expect(venueRows().every((v) => keys.every((k) => !!summaryOf(v.id).pictograms[k]?.state))).toBe(true);
  });

  it("free Player: a (demo) Venue with verified Yes on every need still meetsNeeds", () => {
    const demo = venueRows().filter((v) => v.name.endsWith("(demo)"));
    expect(demo.some((v) => meetsNeeds(summaryOf(v.id).pictograms, NEEDS))).toBe(true);
  });

  it("an Unverified field never passes applyAdvancedFilters verifiedOnly", () => {
    const out = applyAdvancedFilters(filterable(), { ...EMPTY_ADVANCED_FILTERS, verifiedOnly: true }, NEEDS);
    expect(out.every((v) => meetsNeeds(v.pictograms, NEEDS))).toBe(true);
    const failing = filterable().filter((v) => !meetsNeeds(v.pictograms, NEEDS));
    expect(failing.length > 0 && failing.every((v) => !out.some((o) => o.id === v.id))).toBe(true);
  });

  it("free: exactly one ad and one featured, ranked order identical to input", () => {
    const ranked = rankedList();
    expect(ranked.length > 3).toBe(true);
    const featuredL = getFeaturedFor(venueRows().map((v) => v.id));
    const card = getSponsoredCard("basketball");
    expect(featuredL !== null && card !== null).toBe(true);
    const out = composeResults(ranked, { id: featuredL!.venueId }, card, false);
    expect(out.filter((r) => r.kind === "ad").length).toBe(1);
    expect(out.filter((r) => r.kind === "featured").length).toBe(1);
    const order = out.flatMap((r) => (r.kind === "result" ? [r.item.id] : []));
    expect(order).toEqual(ranked.map((r) => r.id));
  });

  it("Premium: no ad, featured still present, ranked order identical", () => {
    setPremium(ALEX, true, NOW);
    expect(alex().premiumSince).not.toBeNull();
    const ranked = rankedList();
    const featuredL = getFeaturedFor(venueRows().map((v) => v.id))!;
    const card = getSponsoredCard("basketball");
    const out = composeResults(ranked, { id: featuredL.venueId }, card, true);
    expect(out.filter((r) => r.kind === "ad").length).toBe(0);
    expect(out.filter((r) => r.kind === "featured").length).toBe(1);
    expect(out.flatMap((r) => (r.kind === "result" ? [r.item.id] : []))).toEqual(ranked.map((r) => r.id));
  });

  it("the featured Venue is Accessible only by its own verified pictograms", () => {
    const f = getFeaturedFor(venueRows().map((v) => v.id))!;
    const pict = summaryOf(f.venueId).pictograms;
    const out = composeResults([{ id: "x" }], { id: f.venueId }, null, false);
    expect(out[0].kind).toBe("featured");
    const blocked = NEEDS.some((k) => !(pict[k].state === "yes" && pict[k].verified));
    expect(blocked ? meetsNeeds(pict, NEEDS) === false : true).toBe(true);
  });

  it("Give: Sponsors rotate in id order, exhaust, then refuse with the exact message and Points unchanged", () => {
    db.update(schema.players).set({ points: 1_000_000 }).where(eq(schema.players.id, ALEX)).run();
    const budgets = sponsorRows();
    const total = budgets.reduce((s, b) => s + b.donationBudgetUsd, 0);
    const count = total / 5;
    const charityId = db.select().from(schema.charities).all()[0].id;
    for (let i = 0; i < count; i++) {
      const r = giveFive(ALEX, charityId, new Date(NOW.getTime() + i * 1000));
      expect(r.ok).toBe(true);
      if (r.ok && i < budgets.length) {
        expect(r.donation.sponsorId).toBe(budgets[i].id);
        expect(r.donation.sponsorName).toBe(budgets[i].name);
      }
    }
    const before = alex().points;
    const refused = giveFive(ALEX, charityId, new Date(NOW.getTime() + 10_000_000));
    expect(refused).toEqual({ ok: false, error: SPONSOR_FUNDS_MESSAGE });
    expect(alex().points).toBe(before);
    const rows = db.select().from(schema.donations).all();
    expect(rows.every((d) => d.sponsorId !== null)).toBe(true);
    expect(rows.length).toBe(count);
    expect(rows.reduce((s, d) => s + d.amountUsd, 0)).toBe(total);
  });

  it("resetDemo restores Sponsors, turns Premium off for everyone and restores Alex Points", () => {
    const seedPoints = alex().points;
    setPremium(ALEX, true, NOW);
    db.update(schema.players).set({ points: 5000 }).where(eq(schema.players.id, ALEX)).run();
    giveFive(ALEX, db.select().from(schema.charities).all()[0].id, NOW);
    expect(sponsorRows().some((s) => s.donatedUsd > 0)).toBe(true);
    resetDemo();
    expect(sponsorRows().every((s) => s.donatedUsd === 0)).toBe(true);
    expect(db.select().from(schema.players).all().every((p) => p.premiumSince === null)).toBe(true);
    expect(alex().points).toBe(seedPoints);
  });

  const publicVenue = () => venueRows().find((v) => v.accessType === "public" && v.sports.length > 0)!;
  const input = (startsAt: string) => {
    const v = publicVenue();
    return {
      venueId: v.id,
      sport: v.sports[0],
      title: "Weekly run",
      startsAt,
      durationMin: 60,
      capacity: 8,
      level: "all" as never,
      beginnerFriendly: true,
      adaptive: false,
    };
  };

  it("series: Premium Player at a public Venue gets 4 sessions a week apart at the same New York time", () => {
    setPremium(ALEX, true, NOW);
    const r = startGroupSeries(input("2026-11-30T23:00:00.000Z"), ALEX, 4, NOW);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.ids.length).toBe(4);
    const rows = r.ids
      .map((id) => db.select().from(schema.groups).where(eq(schema.groups.id, id)).get()!)
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    const p0 = nyParts(new Date(rows[0].startsAt));
    expect(
      rows.every((g, i) => {
        const p = nyParts(new Date(g.startsAt));
        const days = Math.round((new Date(g.startsAt).getTime() - new Date(rows[0].startsAt).getTime()) / 86_400_000);
        return p.hour === p0.hour && p.minute === p0.minute && days === 7 * i;
      }),
    ).toBe(true);
  });

  it("series whose last session is invalid creates nothing", () => {
    setPremium(ALEX, true, NOW);
    const before = db.select().from(schema.groups).all().length;
    const r = startGroupSeries(input("2027-01-10T23:00:00.000Z"), ALEX, 4, NOW);
    expect(r.ok).toBe(false);
    expect(db.select().from(schema.groups).all().length).toBe(before);
  });
});
