/**
 * @jest-environment node
 */
import { count, eq } from "drizzle-orm";
import { drizzle, type SQLJsDatabase } from "drizzle-orm/sql-js";
import { migrate } from "drizzle-orm/sql-js/migrator";
import type { SQLiteTable } from "drizzle-orm/sqlite-core";
import initSqlJs from "sql.js";

import * as schema from "../../schema";
import real from "../ai/venues.json";
import { buildSeed } from "../data";
import { ensureSeeded, resetDemo } from "../index";

const NOW = new Date("2026-11-16T14:00:00Z");
const GROUPS = buildSeed(NOW).groups.length;
const REAL = real.venues.length;
const VENUES = buildSeed(NOW).venues.length;
let db: SQLJsDatabase<typeof schema>;

beforeEach(async () => {
  const SQL = await initSqlJs();
  db = drizzle(new SQL.Database(), { schema });
  migrate(db, { migrationsFolder: "src/db/migrations" });
});

const n = (table: SQLiteTable) => db.select({ n: count() }).from(table).get()!.n;
const alex = () => db.select().from(schema.players).where(eq(schema.players.id, "player_alex")).get()!;
const commonAi = () =>
  db.select().from(schema.observations).where(eq(schema.observations.venueId, "boston-common")).all().find((o) => o.source === "ai");

const commonFact = real.venues
  .find((v) => v.id === "boston-common")!
  .facts.find((f) => f.field === "lighting" && f.method !== "parser")!;
const expectCommonAi = () => {
  const o = commonAi()!;
  expect(o).toBeDefined();
  expect(o.source).toBe("ai");
  expect(o.value).toBe("yes");
  expect(o.sourceUrl!.startsWith("https://app.tenniscity.org/")).toBe(true);
  expect(o.quote!.trim().length).toBeGreaterThan(0);
  expect(o.sourceName).toBe(commonFact.sourceName);
};

describe("real seed on a real SQLite", () => {
  it("seeds once on first launch", () => {
    expect(ensureSeeded(db, NOW)).toBe(true);
    expect(ensureSeeded(db, NOW)).toBe(false);
  });

  it("seeds the venues (venues.json + 30 fictional), the groups and Alex at 460 points", () => {
    ensureSeeded(db, NOW);
    expect([n(schema.venues), n(schema.groups), alex().points, alex().isActive]).toEqual([REAL + 30, GROUPS, 460, true]);
    expect(VENUES).toBe(REAL + 30);
  });

  it("stores the AI observation of boston-common with its source", () => {
    ensureSeeded(db, NOW);
    expectCommonAi();
  });

  it("Reset demo restores Alex, the groups, donations and reports", () => {
    ensureSeeded(db, NOW);
    const gid = db.select().from(schema.groups).all()[0].id;
    db.update(schema.players).set({ points: 10, isActive: false }).where(eq(schema.players.id, "player_alex")).run();
    db.update(schema.players).set({ isActive: true }).where(eq(schema.players.id, "player_maya")).run();
    db.insert(schema.donations)
      .values({ id: "d1", playerId: "player_alex", charityId: "charity_warm_steps", points: 500, amountUsd: 5, sponsorName: "x", createdAt: NOW.toISOString() })
      .run();
    db.insert(schema.groupReports).values({ id: "r1", groupId: gid, playerId: "player_alex", reason: "x", createdAt: NOW.toISOString() }).run();
    db.delete(schema.groupMembers).where(eq(schema.groupMembers.groupId, gid)).run();
    db.delete(schema.groups).where(eq(schema.groups.id, gid)).run();

    resetDemo(db, NOW);

    expect([alex().points, alex().isActive]).toEqual([460, true]);
    expect([n(schema.groups), n(schema.donations), n(schema.groupReports)]).toEqual([GROUPS, 0, 0]);
    expect(n(schema.venues)).toBe(REAL + 30);
  });

  it("keeps the AI observation source after reset", () => {
    ensureSeeded(db, NOW);
    db.delete(schema.observations).where(eq(schema.observations.venueId, "boston-common")).run();
    resetDemo(db, NOW);
    expectCommonAi();
  });
});
