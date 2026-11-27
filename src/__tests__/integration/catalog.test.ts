/** @jest-environment node */
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/sql-js";
import { migrate } from "drizzle-orm/sql-js/migrator";
import initSqlJs from "sql.js";

import { exportOffline, runUrbnCrawl } from "../../../scripts/ingest";
import { createMemoryStore, importVenuesJson, toVenuesJson } from "../../../scripts/catalog/store";
import { slugId } from "../../../scripts/catalog/match";
import { parseParkPage } from "../../../scripts/urbn/parse";
import { syncCatalog } from "@/data/catalogSync";
import * as schema from "@/db/schema";
import { seedDatabase } from "@/db/seed";
import realJson from "@/db/seed/ai/venues.json";
import { computeStatus } from "@/domain/confidence";

jest.mock("@/db/client", () => ({ db: {} }));

const NOW = new Date("2026-11-16T14:00:00Z");
const FIX = path.resolve(__dirname, "..", "..", "..", "scripts", "fixtures", "urbn");
const read = (f: string) => fs.readFileSync(path.join(FIX, f), "utf8");
const LIST_URL = "https://urbnparks.com/boston/basketball-parks-boston/";
const PAGES: Record<string, string> = {
  [LIST_URL]: read("list.html"),
  "https://urbnparks.com/boston/polcari-park/": read("polcari.html"),
  "https://urbnparks.com/boston/smith-playground/": read("smith-playground.html"),
  "https://urbnparks.com/boston/malcolm-x-park/": read("malcolm-x-park.html"),
};
const nameOf = (u: string) => parseParkPage(PAGES[u], u)!.name;
const polcariId = () => slugId(nameOf("https://urbnparks.com/boston/polcari-park/"));
const malcolmId = () => slugId(nameOf("https://urbnparks.com/boston/malcolm-x-park/"));
const smithId = () => slugId(nameOf("https://urbnparks.com/boston/smith-playground/"));

let n = 0;
const deps = (store: ReturnType<typeof createMemoryStore>) => ({
  store,
  now: NOW,
  sleep: async () => {},
  fetchPage: async (url: string) => PAGES[url] ?? "<html><body>no info</body></html>",
  geocode: async (q: string) => (/Smith/.test(q) ? null : { lat: 42.3 + 0.01 * ++n, lng: -71.1 + 0.01 * n }),
});

describe("catalog pipeline integration", () => {
  const store = createMemoryStore();
  let exported: any;
  let tmp: string;

  it("1. crawl creates Polcari with parser fact, enriches Malcolm X, drops Smith, keeps AI facts", async () => {
    const originalIds = new Set<string>(
      JSON.parse(fs.readFileSync(path.resolve(__dirname, "..", "..", "..", "scripts", "sources.json"), "utf8")).map((x: any) => x.id),
    );
    await importVenuesJson(store, { ...realJson, venues: realJson.venues.filter((v) => originalIds.has(v.id)) } as any);
    await runUrbnCrawl(deps(store));
    const venues = await store.allVenues();
    const facts = await store.allFacts();
    const light = facts.find((f) => f.venueId === polcariId() && f.field === "lighting");
    expect(venues.some((v) => v.id === polcariId())).toBe(true);
    expect(light?.value === "yes" && light.quote === "Lights: Yes").toBe(true);
    expect(light?.sourceName === "urbnparks.com" && light.method === "parser").toBe(true);
    const m = venues.find((v) => v.id === malcolmId())!;
    expect(m.sports.includes("basketball") && m.sports.includes("tennis")).toBe(true);
    expect(facts.some((f) => f.venueId === malcolmId() && f.field === "toilets")).toBe(false);
    expect(venues.some((v) => v.id === smithId())).toBe(false);
    expect(facts.some((f) => f.venueId === "boston-common" && f.field === "lighting" && f.method === "ai")).toBe(true);
  });

  it("2. second crawl with same now reads no park page", async () => {
    const s = await runUrbnCrawl(deps(store));
    expect(s.read === 0).toBe(true);
  });

  it("3. exportOffline writes venues.json shaped file", async () => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), "catalog-"));
    const file = path.join(tmp, "venues.json");
    await exportOffline(store, file, NOW.toISOString());
    exported = JSON.parse(fs.readFileSync(file, "utf8"));
    const ids = new Set(exported.venues.map((v: { id: string }) => v.id));
    expect(Array.isArray(exported.venues)).toBe(true);
    expect(ids.has(polcariId()) && ids.has(malcolmId()) && ids.has("boston-common")).toBe(true);
  });

  it("4. buildSeed on exported json has new venues, city unverified lighting, 15-25 groups", () => {
    let seed: any;
    jest.isolateModules(() => {
      jest.doMock("@/db/seed/ai/venues.json", () => ({ __esModule: true, default: exported, ...exported }));
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      seed = require("@/db/seed/data").buildSeed(NOW);
    });
    jest.dontMock("@/db/seed/ai/venues.json");
    expect(seed.venues.some((v: any) => v.id === polcariId())).toBe(true);
    expect(seed.venues.some((v: any) => v.id === malcolmId())).toBe(true);
    const obs = seed.observations.filter((o: any) => o.venueId === polcariId() && o.field === "lighting");
    expect(obs.length > 0 && obs.every((o: any) => o.source === "city")).toBe(true);
    expect(computeStatus(obs, NOW).verified === false).toBe(true);
    expect(seed.groups.length >= 15 && seed.groups.length <= 25).toBe(true);
  });

  it("5. syncCatalog brings Polcari into the app db, fictional venues untouched", async () => {
    const SQL = await initSqlJs();
    const db = drizzle(new SQL.Database(), { schema });
    migrate(db, { migrationsFolder: "src/db/migrations" });
    seedDatabase(db as never, NOW);
    const fictionalBefore = db.select().from(schema.venues).all().filter((v) => v.id.startsWith("venue_"));
    const j = await toVenuesJson(store, NOW.toISOString(), "m");
    const venues = (await store.allVenues()).map((v) => ({
      id: v.id, name: v.name, address: v.address ?? null, lat: v.lat, lng: v.lng, sports: v.sports,
      access_type: v.accessType ?? null, indoor: v.indoor ?? null, opening_hours: v.openingHours ?? null,
      not_seen_since: v.notSeenSince ?? null,
    }));
    const facts = (await store.allFacts()).map((f) => ({
      venue_id: f.venueId, field: f.field, value: f.value, quote: f.quote, source_url: f.sourceUrl,
      source_name: f.sourceName, method: f.method, observed_at: f.observedAt,
    }));
    expect(j.venues.length > 0).toBe(true);
    const r = await syncCatalog(db as never, async () => ({ venues, facts }), NOW);
    expect(r !== null).toBe(true);
    const obs = db.select().from(schema.observations).where(eq(schema.observations.venueId, polcariId())).all();
    expect(db.select().from(schema.venues).where(eq(schema.venues.id, polcariId())).all().length === 1).toBe(true);
    expect(obs.some((o) => o.field === "lighting" && o.source === "city")).toBe(true);
    const fictionalAfter = db.select().from(schema.venues).all().filter((v) => v.id.startsWith("venue_"));
    expect(JSON.stringify(fictionalAfter) === JSON.stringify(fictionalBefore) && fictionalAfter.length > 0).toBe(true);
  });
});
