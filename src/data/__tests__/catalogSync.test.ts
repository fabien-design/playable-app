/** @jest-environment node */
import fs from "fs";
import path from "path";
import { eq } from "drizzle-orm";
import { drizzle, type SQLJsDatabase } from "drizzle-orm/sql-js";
import { migrate } from "drizzle-orm/sql-js/migrator";
import initSqlJs from "sql.js";

import { syncCatalog } from "@/data/catalogSync";
import * as schema from "@/db/schema";
import { seedDatabase } from "@/db/seed";
import { computeStatus } from "@/domain/confidence";

jest.mock("@/db/client", () => ({ db: {} }));

const NOW = new Date("2026-11-16T14:00:00Z");
const SRC = "https://example.org/parks/polcari";

let db: SQLJsDatabase<typeof schema>;
beforeEach(async () => {
  const SQL = await initSqlJs();
  db = drizzle(new SQL.Database(), { schema });
  migrate(db, { migrationsFolder: "src/db/migrations" });
  seedDatabase(db as never, NOW);
});

const venue = (over: Record<string, unknown> = {}) => ({
  id: "polcari-playground",
  name: "Polcari Playground",
  address: "1 Main St, Boston, MA",
  lat: 42.36,
  lng: -71.06,
  sports: ["basketball"],
  access_type: "public",
  indoor: false,
  opening_hours: null,
  not_seen_since: null,
  ...over,
});
const fact = (venue_id: string, field: string, value: string, over: Record<string, unknown> = {}) => ({
  venue_id,
  field,
  value,
  quote: `quote ${field}`,
  source_url: SRC,
  source_name: "Example",
  method: "parser",
  observed_at: "2026-11-10T10:00:00Z",
  ...over,
});
const obsOf = (id: string) => db.select().from(schema.observations).where(eq(schema.observations.venueId, id)).all();
const counts = () => ({
  groups: db.select().from(schema.groups).all().length,
  players: db.select().from(schema.players).all().length,
  venues: db.select().from(schema.venues).all().length,
});
const fetchOf = (venues: unknown[], facts: unknown[]) => jest.fn().mockResolvedValue({ venues, facts });
const run = (f: jest.Mock) => syncCatalog(db as never, f as never, NOW);

describe("syncCatalog", () => {
  it("inserts a new remote venue with its facts as city observations", async () => {
    const f = fetchOf([venue()], [fact("polcari-playground", "lighting", "yes")]);
    const r = await run(f);
    const v = db.select().from(schema.venues).where(eq(schema.venues.id, "polcari-playground")).all();
    expect(v.length).toBe(1);
    expect(v[0].sports.includes("basketball" as never)).toBe(true);
    const o = obsOf("polcari-playground");
    expect(o.length).toBe(1);
    expect(o[0].source).toBe("city");
    expect(o[0].sourceUrl).toBe(SRC);
    expect(o[0].quote).toBe("quote lighting");
    expect(r).toEqual({ venues: 1, facts: 1 });
  });

  it("does not verify a lighting yes coming from the catalog", async () => {
    await run(fetchOf([venue()], [fact("polcari-playground", "lighting", "yes")]));
    const o = obsOf("polcari-playground");
    expect(computeStatus(o as never, NOW).verified).toBe(false);
  });

  it("updates an existing real venue and replaces its catalog observations without duplicates", async () => {
    const data = [fact("boston-common", "lighting", "no")];
    const v = [venue({ id: "boston-common", name: "Boston Common Renamed", lat: 42.5, lng: -71.2 })];
    await run(fetchOf(v, data));
    const row = db.select().from(schema.venues).where(eq(schema.venues.id, "boston-common")).all()[0];
    expect(row.name).toBe("Boston Common Renamed");
    expect(row.lat).toBe(42.5);
    expect(row.lng).toBe(-71.2);
    const n1 = obsOf("boston-common").length;
    await run(fetchOf(v, data));
    expect(obsOf("boston-common").length).toBe(n1);
    const lighting = obsOf("boston-common").filter((o) => o.field === "lighting" && o.source === "city");
    expect(lighting.length).toBe(1);
    expect(lighting[0].value).toBe("no");
  });

  it("never touches demo venues, player/manager/correction observations, groups, players", async () => {
    const before = counts();
    const demoBefore = db.select().from(schema.venues).all().filter((x) => x.id.startsWith("venue_"));
    const pl = db.select().from(schema.players).all()[0];
    db.insert(schema.observations)
      .values({
        id: "obs_test_player",
        venueId: "boston-common",
        field: "lighting",
        value: "no",
        source: "player",
        playerId: pl.id,
        observedAt: NOW.toISOString(),
      })
      .run();
    const isProtected = (s: string) => ["player", "manager", "correction"].includes(s);
    const protectedBefore = db.select().from(schema.observations).all().filter((o) => isProtected(o.source)).length;
    await run(fetchOf([venue(), venue({ id: "boston-common" })], [fact("boston-common", "lighting", "yes")]));
    const protectedAfter = db.select().from(schema.observations).all().filter((o) => isProtected(o.source)).length;
    expect(protectedAfter).toBe(protectedBefore);
    expect(obsOf("boston-common").some((o) => o.id === "obs_test_player")).toBe(true);
    const after = counts();
    expect(after.groups).toBe(before.groups);
    expect(after.players).toBe(before.players);
    expect(after.venues).toBe(before.venues + 1);
    const demoAfter = db.select().from(schema.venues).all().filter((x) => x.id.startsWith("venue_"));
    expect(JSON.stringify(demoAfter) === JSON.stringify(demoBefore)).toBe(true);
  });

  it("keeps a remote venue flagged not_seen_since locally", async () => {
    await run(fetchOf([venue({ not_seen_since: "2026-10-01T00:00:00Z" })], []));
    const q = () => db.select().from(schema.venues).where(eq(schema.venues.id, "polcari-playground")).all();
    expect(q().length).toBe(1);
    const again = await run(fetchOf([], []));
    expect(again !== null).toBe(true);
    expect(q().length).toBe(1);
  });

  it("returns null, logs [CATALOG] and leaves data unchanged when the fetch rejects", async () => {
    const snap = () =>
      JSON.stringify([db.select().from(schema.venues).all(), db.select().from(schema.observations).all()]);
    const before = snap();
    const log = jest.spyOn(console, "log").mockImplementation(() => {});
    const r = await run(jest.fn().mockRejectedValue(new Error("offline")));
    const calls = log.mock.calls.map((c) => String(c[0]));
    log.mockRestore();
    expect(r === null).toBe(true);
    expect(calls.some((m) => m.startsWith("[CATALOG]"))).toBe(true);
    expect(snap() === before).toBe(true);
  });
});

describe("secrets guard", () => {
  it("no file under src/ or app/ contains the Supabase secret key markers", () => {
    const root = process.cwd();
    const hits: string[] = [];
    const walk = (dir: string) => {
      if (!fs.existsSync(dir)) return;
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) {
          if (e.name !== "__tests__") walk(p);
        } else if (/\.tsx?$/.test(e.name)) {
          const t = fs.readFileSync(p, "utf8");
          if (t.includes("SUPABASE_SECRET_KEY") || t.includes("sb_secret_")) hits.push(p);
        }
      }
    };
    walk(path.join(root, "src"));
    walk(path.join(root, "app"));
    expect(hits.length).toBe(0);
  });
});

describe("getSupabase", () => {
  const load = (url: string, key: string) => {
    const old = { ...process.env };
    process.env.EXPO_PUBLIC_SUPABASE_URL = url;
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = key;
    let out: unknown = "unset";
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      out = require("@/data/supabase").getSupabase();
    });
    process.env = old;
    return out;
  };
  it("returns null when the URL is empty", () => {
    expect(load("", "sb_publishable_x") === null).toBe(true);
  });
  it("returns null when the publishable key is empty", () => {
    expect(load("https://x.supabase.co", "") === null).toBe(true);
  });
});
