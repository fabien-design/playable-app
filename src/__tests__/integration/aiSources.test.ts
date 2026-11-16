/** @jest-environment node */
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/sql-js";
import { migrate } from "drizzle-orm/sql-js/migrator";
import initSqlJs from "sql.js";

import { exportOffline, makeAiGate, runListPage, runUrbnCrawl } from "../../../scripts/ingest";
import { createMemoryStore, importVenuesJson } from "../../../scripts/catalog/store";
import { slugId } from "../../../scripts/catalog/match";
import { parseParkPage } from "../../../scripts/urbn/parse";
import { extractFromText } from "@/ai/extract";
import { clearAiCache } from "@/ai/gemini";
import { clearAiLog } from "@/ai/log";
import { syncCatalog } from "@/data/catalogSync";
import * as schema from "@/db/schema";
import { seedDatabase } from "@/db/seed";
import realJson from "@/db/seed/ai/venues.json";
import { computeStatus } from "@/domain/confidence";

jest.mock("@/db/client", () => ({ db: {} }));

const NOW = new Date("2026-11-16T14:00:00Z");
const ROOT = path.resolve(__dirname, "..", "..", "..");
const URBN = path.join(ROOT, "scripts", "fixtures", "urbn");
const readU = (f: string) => fs.readFileSync(path.join(URBN, f), "utf8");
const TENNIS_URL = "https://outdoors.cometoboston.com/free-tennis-courst-in-boston";
const TENNIS_HTML = fs.readFileSync(path.join(ROOT, "src", "ai", "__tests__", "fixtures", "cometoboston.html"), "utf8");
const LIST_URL = "https://urbnparks.com/boston/basketball-parks-boston/";
const POLCARI_URL = "https://urbnparks.com/boston/polcari-park/";
const PAGES: Record<string, string> = {
  [LIST_URL]: readU("list.html"),
  [POLCARI_URL]: readU("polcari.html"),
  "https://urbnparks.com/boston/smith-playground/": readU("smith-playground.html"),
  "https://urbnparks.com/boston/malcolm-x-park/": readU("malcolm-x-park.html"),
};
const polcariName = () => parseParkPage(PAGES[POLCARI_URL], POLCARI_URL)!.name;
const polcariId = () => slugId(polcariName());
const crosbyId = slugId("Crosby Park");

const vf = (field: string, value: string, quote: string) => ({ field, value, confidence: 0.9, quote });
const envelope = (content: unknown) =>
  ({
    ok: true,
    status: 200,
    json: async () => ({ candidates: [{ content: { role: "model", parts: [{ text: JSON.stringify(content) }] } }] }),
  }) as unknown as Response;
const fakeGemini = jest.fn(async (_u: unknown, init: any) => {
  const msg = JSON.stringify(JSON.parse(init.body).contents ?? "");
  const venues: unknown[] = [];
  if (msg.includes("Crosby Park") && msg.includes("4 ( 4 Lighted)"))
    venues.push({
      name: "Crosby Park",
      address: "85 Oxford St, Cambridge, MA",
      sports: ["tennis"],
      facts: [vf("lighting", "yes", "4 ( 4 Lighted)")],
      events: [],
    });
  if (msg.includes("No Lighting"))
    venues.push({ name: "Boston Common", sports: ["tennis"], facts: [vf("lighting", "no", "No Lighting")], events: [] });
  return envelope({ venues });
});

let g = 0;
const geocode = async () => ({ lat: 42.3 + 0.01 * ++g, lng: -71.1 + 0.01 * g });
const gate = () => {
  let t = 0;
  return makeAiGate({
    limit: 30,
    now: () => t,
    sleep: async (ms: number) => {
      t += ms;
    },
  });
};

describe("AI sources integration", () => {
  const store = createMemoryStore();
  let exported: any;

  beforeAll(async () => {
    clearAiCache();
    clearAiLog();
    const originalIds = new Set<string>(
      JSON.parse(fs.readFileSync(path.join(ROOT, "scripts", "sources.json"), "utf8")).map((x: any) => x.id),
    );
    await importVenuesJson(store, { ...realJson, venues: realJson.venues.filter((v) => originalIds.has(v.id)) } as any);
  });

  it("1. tennis list page creates Crosby Park and adds a conflicting no to Boston Common", async () => {
    const before = (await store.allFacts()).filter((f) => f.venueId === "boston-common" && f.field === "lighting");
    expect(before.some((f) => f.value === "yes")).toBe(true);
    await runListPage(TENNIS_URL, {
      store,
      now: NOW,
      fetchPage: async () => TENNIS_HTML,
      extract: (text, ctx) => extractFromText(text, ctx, { fetch: fakeGemini as any, apiKey: "K", retryDelayMs: 0 }),
      geocode,
      aiGate: gate(),
    });
    const venues = await store.allVenues();
    const facts = await store.allFacts();
    const crosby = venues.find((v) => v.id === crosbyId);
    expect(crosby !== undefined).toBe(true);
    expect(/Oxford St/.test(crosby!.address ?? "")).toBe(true);
    const cl = facts.find((f) => f.venueId === crosbyId && f.field === "lighting");
    expect(cl?.value === "yes" && cl.method === "ai").toBe(true);
    const bc = facts.filter((f) => f.venueId === "boston-common" && f.field === "lighting");
    expect(bc.some((f) => f.value === "yes")).toBe(true);
    expect(bc.some((f) => f.value === "no" && f.sourceName === "outdoors.cometoboston.com")).toBe(true);
  });

  it("2. urbn crawl gives Polcari one ai and one parser lighting fact", async () => {
    await runUrbnCrawl({
      store,
      now: NOW,
      sleep: async () => {},
      fetchPage: async (u: string) => PAGES[u] ?? "<html><body>no info</body></html>",
      geocode: async () => ({ lat: 42.33, lng: -71.08 }),
      aiGate: gate(),
      extract: (async (text: string) => ({
        venues:
          /Lights:\s*Yes/.test(text) && /polcari/i.test(text)
            ? [{ name: polcariName(), sports: ["basketball"], facts: [vf("lighting", "yes", "Lights: Yes")], events: [] }]
            : [],
      })) as any,
    });
    const l = (await store.allFacts()).filter((f) => f.venueId === polcariId() && f.field === "lighting");
    expect(l.filter((f) => f.method === "ai").length === 1).toBe(true);
    expect(l.filter((f) => f.method === "parser").length === 1).toBe(true);
  });

  it("3. export and buildSeed: Common lighting conflicting, Polcari two sources", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "aisrc-"));
    const file = path.join(dir, "venues.json");
    await exportOffline(store, file, NOW.toISOString());
    exported = JSON.parse(fs.readFileSync(file, "utf8"));
    let seed: any;
    jest.isolateModules(() => {
      jest.doMock("@/db/seed/ai/venues.json", () => ({ __esModule: true, default: exported, ...exported }));
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      seed = require("@/db/seed/data").buildSeed(NOW);
    });
    jest.dontMock("@/db/seed/ai/venues.json");
    const common = seed.observations.filter((o: any) => o.venueId === "boston-common" && o.field === "lighting");
    const cs = computeStatus(common, NOW);
    expect(common.some((o: any) => o.value === "yes") && common.some((o: any) => o.value === "no")).toBe(true);
    expect(cs.state === "unverified" && cs.verified === false && cs.estimated === false).toBe(true);
    const pol = seed.observations.filter((o: any) => o.venueId === polcariId() && o.field === "lighting");
    expect(pol.length === 2).toBe(true);
    expect(pol.some((o: any) => o.source === "ai") && pol.some((o: any) => o.source === "city")).toBe(true);
  });

  it("4. syncCatalog brings Crosby Park locally, demo venues untouched", async () => {
    const SQL = await initSqlJs();
    const db = drizzle(new SQL.Database(), { schema });
    migrate(db, { migrationsFolder: "src/db/migrations" });
    seedDatabase(db as never, NOW);
    const demoBefore = db.select().from(schema.venues).all().filter((v) => v.name.endsWith("(demo)"));
    const venues = (await store.allVenues()).map((v) => ({
      id: v.id, name: v.name, address: v.address ?? null, lat: v.lat, lng: v.lng, sports: v.sports,
      access_type: v.accessType ?? null, indoor: v.indoor ?? null, opening_hours: v.openingHours ?? null,
      not_seen_since: v.notSeenSince ?? null,
    }));
    const facts = (await store.allFacts()).map((f) => ({
      venue_id: f.venueId, field: f.field, value: f.value, quote: f.quote, source_url: f.sourceUrl,
      source_name: f.sourceName, method: f.method, observed_at: f.observedAt,
    }));
    const r = await syncCatalog(db as never, async () => ({ venues, facts }), NOW);
    expect(r !== null).toBe(true);
    expect(db.select().from(schema.venues).where(eq(schema.venues.id, crosbyId)).all().length === 1).toBe(true);
    const demoAfter = db.select().from(schema.venues).all().filter((v) => v.name.endsWith("(demo)"));
    expect(demoBefore.length > 0 && JSON.stringify(demoAfter) === JSON.stringify(demoBefore)).toBe(true);
  });
});
