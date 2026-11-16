/** @jest-environment node */
import * as fs from "fs";
import * as path from "path";
import {
  createMemoryStore,
  createSupabaseStore,
  supabaseFromEnv,
  toVenuesJson,
  importVenuesJson,
} from "../store";

const venue = (id: string, extra: any = {}) => ({ id, name: id.toUpperCase(), lat: 42.3, lng: -71.1, sports: ["tennis"], ...extra });
const fact = (field: string, sourceUrl: string, value: any = "yes") => ({
  field, value, quote: `q-${field}`, sourceUrl, sourceName: "S", method: "ai" as const, observedAt: "2026-11-01T00:00:00.000Z",
});
const DAY = 86400000;

describe("memory store", () => {
  it("upserts a venue without duplicating", async () => {
    const s: any = createMemoryStore();
    await s.upsertVenue(venue("a"));
    await s.upsertVenue(venue("a", { name: "New" }));
    const all = await s.allVenues();
    expect(all.length === 1 && all[0].name === "New").toBe(true);
  });
  it("addFacts replaces only the facts of that venue and url", async () => {
    const s: any = createMemoryStore();
    await s.upsertVenue(venue("a"));
    await s.upsertVenue(venue("b"));
    await s.addFacts("a", "http://u1", [fact("lighting", "http://u1"), fact("parking", "http://u1")]);
    await s.addFacts("a", "http://u2", [fact("water", "http://u2")]);
    await s.addFacts("b", "http://u1", [fact("lighting", "http://u1")]);
    await s.addFacts("a", "http://u1", [fact("restroom", "http://u1")]);
    const facts = await s.allFacts();
    const fa = facts.filter((f: any) => f.venueId === "a").map((f: any) => f.field).sort();
    expect(JSON.stringify(fa) === JSON.stringify(["restroom", "water"])).toBe(true);
    expect(facts.filter((f: any) => f.venueId === "b").length === 1).toBe(true);
  });
  it("pagesDue returns never recorded urls", async () => {
    const s: any = createMemoryStore();
    const due = await s.pagesDue(["x"], new Date());
    expect(due.length === 1 && due[0] === "x").toBe(true);
  });
  it("pagesDue skips fresh pages and returns old ones", async () => {
    const s: any = createMemoryStore();
    const now = new Date("2026-11-16T12:00:00Z");
    await s.recordPage("fresh", "park", new Date(now.getTime() - DAY), 200);
    await s.recordPage("old", "park", new Date(now.getTime() - 3 * DAY), 200);
    const due = await s.pagesDue(["fresh", "old", "new"], now);
    expect(due.includes("fresh")).toBe(false);
    expect(due.includes("old") && due.includes("new")).toBe(true);
  });
  it("pagesDue treats exactly maxAgeDays as due and honors a custom maxAgeDays", async () => {
    const s: any = createMemoryStore();
    const now = new Date("2026-11-16T12:00:00Z");
    await s.recordPage("edge", "list", new Date(now.getTime() - 2 * DAY), 200);
    const a = await s.pagesDue(["edge"], now);
    const b = await s.pagesDue(["edge"], now, 5);
    expect(a.length === 1 && b.length === 0).toBe(true);
  });
  it("markNotSeen flags unseen venues of the source, never deletes, and clears seen ones", async () => {
    const s: any = createMemoryStore();
    const now = new Date("2026-11-16T12:00:00Z");
    for (const id of ["a", "b", "c"]) await s.upsertVenue(venue(id));
    await s.addFacts("a", "http://src/1", [fact("x", "http://src/1")]);
    await s.addFacts("b", "http://src/2", [fact("x", "http://src/2")]);
    await s.addFacts("c", "http://other/1", [fact("x", "http://other/1")]);
    await s.markNotSeen("http://src/", ["a"], now);
    let all = await s.allVenues();
    const get = (id: string) => all.find((v: any) => v.id === id);
    expect(all.length === 3).toBe(true);
    expect(!!get("b").notSeenSince).toBe(true);
    expect(get("a").notSeenSince == null).toBe(true);
    expect(!!get("a").lastSeenAt).toBe(true);
    expect(get("c").notSeenSince == null).toBe(true);
    await s.markNotSeen("http://src/", ["a", "b"], new Date(now.getTime() + DAY));
    all = await s.allVenues();
    expect(get("b").notSeenSince == null).toBe(true);
  });
});

function fakeClient() {
  const calls: { table: string; chain: { method: string; args: any[] }[] }[] = [];
  const client = {
    from(table: string) {
      const entry = { table, chain: [] as { method: string; args: any[] }[] };
      calls.push(entry);
      const proxy: any = new Proxy(() => {}, {
        get(_t, prop) {
          if (prop === "then") return (res: any) => Promise.resolve({ data: [], error: null }).then(res);
          return (...args: any[]) => { entry.chain.push({ method: String(prop), args }); return proxy; };
        },
      });
      return proxy;
    },
  };
  return { client, calls };
}

describe("supabase store", () => {
  it("upsertVenue upserts catalog_venues on id with snake_case columns", async () => {
    const { client, calls } = fakeClient();
    const s: any = createSupabaseStore(client as any);
    await s.upsertVenue(venue("a", { accessType: "public", openingHours: "6-9", firstSeenAt: "2026-11-01", lastSeenAt: "2026-11-02", notSeenSince: null }));
    const c = calls.find((x) => x.table === "catalog_venues")!;
    const up = c.chain.find((m) => m.method === "upsert")!;
    expect(up.args[1].onConflict === "id").toBe(true);
    const row = up.args[0];
    expect(row.id === "a" && row.access_type === "public" && row.opening_hours === "6-9").toBe(true);
    expect("first_seen_at" in row && "last_seen_at" in row && "not_seen_since" in row).toBe(true);
    expect("accessType" in row || "openingHours" in row).toBe(false);
  });
  it("addFacts deletes by venue_id and source_url then inserts snake_case rows", async () => {
    const { client, calls } = fakeClient();
    const s: any = createSupabaseStore(client as any);
    await s.addFacts("a", "http://u1", [fact("lighting", "http://u1")]);
    const factCalls = calls.filter((x) => x.table === "catalog_facts");
    const methods = factCalls.flatMap((c) => c.chain.map((m) => m.method));
    expect(methods.indexOf("delete") !== -1 && methods.indexOf("insert") > methods.indexOf("delete")).toBe(true);
    const eqs = factCalls.flatMap((c) => c.chain.filter((m) => m.method === "eq").map((m) => m.args.join("=")));
    expect(eqs.includes("venue_id=a") && eqs.includes("source_url=http://u1")).toBe(true);
    const ins = factCalls.flatMap((c) => c.chain).find((m) => m.method === "insert")!;
    const row = ([] as any[]).concat(ins.args[0])[0];
    expect(row.venue_id === "a" && row.source_url === "http://u1" && row.source_name === "S" && row.observed_at === "2026-11-01T00:00:00.000Z").toBe(true);
    expect("venueId" in row || "sourceUrl" in row).toBe(false);
  });
  it("recordPage upserts catalog_pages on url", async () => {
    const { client, calls } = fakeClient();
    const s: any = createSupabaseStore(client as any);
    await s.recordPage("http://p", "park", new Date("2026-11-16T00:00:00Z"), 200);
    const c = calls.find((x) => x.table === "catalog_pages")!;
    const up = c.chain.find((m) => m.method === "upsert")!;
    expect(up.args[1].onConflict === "url").toBe(true);
    expect(up.args[0].url === "http://p" && up.args[0].status === 200 && "last_fetched_at" in up.args[0] && up.args[0].kind === "park").toBe(true);
  });
});

describe("supabaseFromEnv", () => {
  const url = "https://x.supabase.co";
  it("returns null without a secret key", () => {
    expect(supabaseFromEnv({ SUPABASE_URL: url }, jest.fn() as any) === null).toBe(true);
  });
  it("returns null without a url", () => {
    expect(supabaseFromEnv({ SUPABASE_SECRET_KEY: "sek" }, jest.fn() as any) === null).toBe(true);
  });
  it("builds a client with the secret key from SUPABASE_URL", () => {
    const fn = jest.fn((..._a: any[]) => fakeClient().client);
    const s = supabaseFromEnv({ SUPABASE_URL: url, SUPABASE_SECRET_KEY: "sek" }, fn as any);
    expect(s !== null && fn.mock.calls[0][0] === url && fn.mock.calls[0][1] === "sek").toBe(true);
  });
  it("accepts EXPO_PUBLIC_SUPABASE_URL", () => {
    const fn = jest.fn((..._a: any[]) => fakeClient().client);
    supabaseFromEnv({ EXPO_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: "sek" }, fn as any);
    expect(fn.mock.calls[0][0] === url).toBe(true);
  });
  it("throws when an EXPO_PUBLIC_ variable equals the secret key", () => {
    const env = { SUPABASE_URL: url, SUPABASE_SECRET_KEY: "sek", EXPO_PUBLIC_FOO: "sek" };
    let threw = false;
    try { supabaseFromEnv(env, jest.fn() as any); } catch { threw = true; }
    expect(threw).toBe(true);
  });
  it("throws when EXPO_PUBLIC_SUPABASE_SECRET_KEY exists", () => {
    const env = { SUPABASE_URL: url, SUPABASE_SECRET_KEY: "sek", EXPO_PUBLIC_SUPABASE_SECRET_KEY: "other" };
    let threw = false;
    try { supabaseFromEnv(env, jest.fn() as any); } catch { threw = true; }
    expect(threw).toBe(true);
  });
  it("does not throw for an unrelated EXPO_PUBLIC_ value", () => {
    const env = { SUPABASE_URL: url, SUPABASE_SECRET_KEY: "sek", EXPO_PUBLIC_SUPABASE_ANON_KEY: "anon" };
    let threw = false;
    try { supabaseFromEnv(env, jest.fn((..._a: any[]) => fakeClient().client) as any); } catch { threw = true; }
    expect(threw).toBe(false);
  });
});

describe("venues.json round trip", () => {
  const json: any = JSON.parse(
    fs.readFileSync(path.resolve(__dirname, "../../../src/db/seed/ai/venues.json"), "utf8"),
  );
  it("toVenuesJson has the venues.json shape", async () => {
    const s: any = createMemoryStore();
    await importVenuesJson(s, json);
    const out: any = await toVenuesJson(s, "2026-01-01T00:00:00.000Z", "m");
    expect(out.generatedAt === "2026-01-01T00:00:00.000Z" && out.model === "m" && Array.isArray(out.venues)).toBe(true);
  });
  it("keeps ids, names, coordinates and sports", async () => {
    const s: any = createMemoryStore();
    await importVenuesJson(s, json);
    const out: any = await toVenuesJson(s, "g", "m");
    const byId = new Map<string, any>(out.venues.map((v: any) => [v.id, v]));
    expect(out.venues.length === json.venues.length).toBe(true);
    const ok = json.venues.every((v: any) => {
      const o = byId.get(v.id);
      return o && o.name === v.name && o.lat === v.lat && o.lng === v.lng &&
        JSON.stringify([...o.sports].sort()) === JSON.stringify([...v.sports].sort());
    });
    expect(ok).toBe(true);
  });
  it("keeps the facts of every venue", async () => {
    const s: any = createMemoryStore();
    await importVenuesJson(s, json);
    const out: any = await toVenuesJson(s, "g", "m");
    const key = (f: any) => [f.field, f.value, f.quote, f.sourceUrl].join("|");
    const byId = new Map<string, any>(out.venues.map((v: any) => [v.id, v]));
    const total = json.venues.reduce((n: number, v: any) => n + v.facts.length, 0);
    expect(total > 0).toBe(true);
    const ok = json.venues.every((v: any) =>
      JSON.stringify(v.facts.map(key).sort()) === JSON.stringify(byId.get(v.id).facts.map(key).sort()));
    expect(ok).toBe(true);
  });
});
