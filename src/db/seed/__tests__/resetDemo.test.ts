/**
 * @jest-environment node
 */
// The real migrations and seed, on an in-memory SQLite (sql.js) instead of the phone's expo-sqlite.
import { count, eq } from "drizzle-orm";
import { drizzle, type SQLJsDatabase } from "drizzle-orm/sql-js";
import { migrate } from "drizzle-orm/sql-js/migrator";
import type { SQLiteTable } from "drizzle-orm/sqlite-core";
import initSqlJs from "sql.js";

import * as schema from "../../schema";
import { ensureSeeded, resetDemo } from "../index";

const NOW = new Date("2026-11-10T14:00:00Z");
let db: SQLJsDatabase<typeof schema>;

beforeEach(async () => {
  const SQL = await initSqlJs();
  db = drizzle(new SQL.Database(), { schema });
  migrate(db, { migrationsFolder: "src/db/migrations" });
});

const n = (table: SQLiteTable) => db.select({ n: count() }).from(table).get()!.n;
const alex = () => db.select().from(schema.players).where(eq(schema.players.id, "player_alex")).get()!;

describe("seed on a real SQLite", () => {
  it("seeds once on first launch", () => {
    expect(ensureSeeded(db, NOW)).toBe(true);
    expect(ensureSeeded(db, NOW)).toBe(false);
    expect([n(schema.venues), n(schema.groups), alex().points, alex().isActive]).toEqual([30, 25, 460, true]);
  });

  it("Reset demo brings back Alex with 460 points and the original Groups", () => {
    ensureSeeded(db, NOW);
    // Play the demo: Alex gives, becomes Maya, a Group is deleted, a report is filed.
    db.update(schema.players).set({ points: 10, isActive: false }).where(eq(schema.players.id, "player_alex")).run();
    db.update(schema.players).set({ isActive: true }).where(eq(schema.players.id, "player_maya")).run();
    db.insert(schema.donations)
      .values({ id: "d1", playerId: "player_alex", charityId: "charity_warm_steps", points: 500, amountUsd: 5, sponsorName: "x", createdAt: NOW.toISOString() })
      .run();
    db.insert(schema.groupReports).values({ id: "r1", groupId: "group_eastside_soccer", playerId: "player_alex", reason: "x", createdAt: NOW.toISOString() }).run();
    db.delete(schema.groupMembers).where(eq(schema.groupMembers.groupId, "group_riverside_pickup")).run();
    db.delete(schema.groups).where(eq(schema.groups.id, "group_riverside_pickup")).run();

    resetDemo(db, NOW);

    expect([alex().points, alex().isActive]).toEqual([460, true]);
    expect([n(schema.groups), n(schema.donations), n(schema.groupReports)]).toEqual([25, 0, 0]);
    expect(db.select().from(schema.groups).where(eq(schema.groups.id, "group_riverside_pickup")).get()?.title).toBe("Pick-up basketball");
  });
});
