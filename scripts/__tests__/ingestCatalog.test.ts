/** @jest-environment node */
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { createMemoryStore, type CatalogStore } from "../catalog/store";
import { parkQuery, slugId } from "../catalog/match";
import { parseParkPage } from "../urbn/parse";

const FIX = path.resolve(__dirname, "..", "fixtures", "urbn");
const read = (f: string) => fs.readFileSync(path.join(FIX, f), "utf8");
const LIST_URL = "https://urbnparks.com/boston/basketball-parks-boston/";
const PAGES: Record<string, string> = {
  [LIST_URL]: read("list.html"),
  "https://urbnparks.com/boston/polcari-park/": read("polcari.html"),
  "https://urbnparks.com/boston/smith-playground/": read("smith-playground.html"),
  "https://urbnparks.com/boston/malcolm-x-park/": read("malcolm-x-park.html"),
};
const PARKS = Object.keys(PAGES).filter((u) => u !== LIST_URL);
const NOW = new Date("2026-11-16T12:00:00Z");

function load(): any {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require("../ingest");
}

function makeDeps(store: CatalogStore, extra: Record<string, unknown> = {}) {
  const fetched: string[] = [];
  const queries: string[] = [];
  return {
    fetched,
    queries,
    deps: {
      store,
      now: NOW,
      sleep: async () => {},
      fetchPage: async (url: string) => {
        fetched.push(url);
        return PAGES[url] ?? "<html><body>no info</body></html>";
      },
      geocode: async (q: string) => {
        queries.push(q);
        return /Smith/.test(q) ? null : { lat: 42.33, lng: -71.08 };
      },
      ...extra,
    },
  };
}

const nameOf = (url: string) => parseParkPage(PAGES[url], url)!.name;
const polcariName = () => nameOf("https://urbnparks.com/boston/polcari-park/");
const malcolmName = () => nameOf("https://urbnparks.com/boston/malcolm-x-park/");
const smithName = () => nameOf("https://urbnparks.com/boston/smith-playground/");

describe("runUrbnCrawl", () => {
  it("exports runUrbnCrawl, exportOffline, pickStore", () => {
    const m = load();
    expect(typeof m.runUrbnCrawl).toBe("function");
    expect(typeof m.exportOffline).toBe("function");
    expect(typeof m.pickStore).toBe("function");
  });

  it("first run creates Polcari and Malcolm X, Smith is notFound and absent", async () => {
    const store = createMemoryStore();
    const { deps, fetched } = makeDeps(store);
    const s = await load().runUrbnCrawl(deps);
    const venues = await store.allVenues();
    const polcariId = slugId(polcariName());
    const malcolmId = slugId(malcolmName());
    expect(s.created.includes(polcariId)).toBe(true);
    expect(s.created.includes(malcolmId)).toBe(true);
    expect(venues.some((v) => v.id === polcariId)).toBe(true);
    expect(s.notFound.length).toBe(1);
    expect(
      s.notFound.join(" ").includes("Smith") || s.notFound.includes(slugId(smithName())),
    ).toBe(true);
    expect(venues.some((v) => v.id === slugId(smithName()))).toBe(false);
    expect(s.other > 0).toBe(true);
    for (const u of PARKS) expect(fetched.includes(u)).toBe(true);
  });

  it("facts: Polcari lighting yes with quote, Malcolm X sports and no toilets", async () => {
    const store = createMemoryStore();
    await load().runUrbnCrawl(makeDeps(store).deps);
    const facts = await store.allFacts();
    const venues = await store.allVenues();
    const pId = slugId(polcariName());
    const mId = slugId(malcolmName());
    const light = facts.find((f) => f.venueId === pId && f.field === "lighting");
    expect(light?.value).toBe("yes");
    expect(light?.quote).toBe("Lights: Yes");
    expect(light?.sourceName).toBe("urbnparks.com");
    expect(light?.method).toBe("parser");
    const m = venues.find((v) => v.id === mId)!;
    expect(m.sports.includes("basketball")).toBe(true);
    expect(m.sports.includes("tennis")).toBe(true);
    expect(facts.some((f) => f.venueId === mId && f.field === "toilets")).toBe(false);
  });

  it("records every fetched park URL as a page (not due right after)", async () => {
    const store = createMemoryStore();
    await load().runUrbnCrawl(makeDeps(store).deps);
    const due = await store.pagesDue(PARKS, NOW, 2);
    expect(due.length).toBe(0);
  });

  it("enriches an existing Venue with the same normalized name", async () => {
    const store = createMemoryStore();
    await store.upsertVenue({
      id: "polcari-existing",
      name: "Polcari Park",
      lat: 42.33,
      lng: -71.08,
      sports: [],
    });
    const s = await load().runUrbnCrawl(makeDeps(store).deps);
    const venues = await store.allVenues();
    const facts = await store.allFacts();
    expect(s.enriched.includes("polcari-existing")).toBe(true);
    expect(facts.some((f) => f.venueId === "polcari-existing" && f.field === "lighting")).toBe(true);
    expect(venues.filter((v) => /polcari/i.test(v.name)).length).toBe(1);
  });

  it("second run same now skips fresh pages; now+3 days re-reads", async () => {
    const store = createMemoryStore();
    await load().runUrbnCrawl(makeDeps(store).deps);
    const again = makeDeps(store);
    const s2 = await load().runUrbnCrawl(again.deps);
    expect(s2.read).toBe(0);
    expect(s2.skippedFresh > 0).toBe(true);
    for (const u of PARKS) expect(again.fetched.includes(u)).toBe(false);
    const later = makeDeps(store, { now: new Date(NOW.getTime() + 3 * 86400000) });
    const s3 = await load().runUrbnCrawl(later.deps);
    expect(s3.read > 0).toBe(true);
    expect(later.fetched.includes("https://urbnparks.com/boston/polcari-park/")).toBe(true);
  });

  it("limit 1 fetches at most one park page", async () => {
    const { deps, fetched } = makeDeps(createMemoryStore(), { limit: 1 });
    await load().runUrbnCrawl(deps);
    expect(fetched.filter((u) => PARKS.includes(u)).length <= 1).toBe(true);
  });

  it("geocodes only parks not in store, with parkQuery(name, neighborhood)", async () => {
    const store = createMemoryStore();
    await store.upsertVenue({
      id: "polcari-existing",
      name: "Polcari Park",
      lat: 42.33,
      lng: -71.08,
      sports: [],
    });
    const { deps, queries } = makeDeps(store);
    await load().runUrbnCrawl(deps);
    const mp = parseParkPage(PAGES["https://urbnparks.com/boston/malcolm-x-park/"], "")!;
    expect(queries.includes(parkQuery(mp.name, mp.neighborhood))).toBe(true);
    expect(queries.some((q) => /Polcari/i.test(q))).toBe(false);
  });

  it("never deletes venues; markNotSeen flags absent urbnparks venue", async () => {
    const store = createMemoryStore();
    const u = "https://urbnparks.com/boston/old-urbn/";
    await store.upsertVenue({ id: "old-urbn", name: "Old Urbn Court", lat: 42.3, lng: -71.1, sports: [] });
    await store.addFacts("old-urbn", u, [
      {
        field: "lighting",
        value: "yes",
        quote: "Lights: Yes",
        sourceUrl: u,
        sourceName: "urbnparks.com",
        method: "parser",
        observedAt: NOW.toISOString(),
      },
    ]);
    const before = (await store.allVenues()).length;
    await load().runUrbnCrawl(makeDeps(store).deps);
    const after = await store.allVenues();
    expect(after.length >= before).toBe(true);
    const old = after.find((v) => v.id === "old-urbn");
    expect(old).toBeDefined();
    expect(!!old?.notSeenSince).toBe(true);
  });
});

describe("exportOffline / pickStore", () => {
  it("exportOffline writes venues.json shape", async () => {
    const store = createMemoryStore();
    await store.upsertVenue({ id: "x", name: "X", lat: 1, lng: 2, sports: [] });
    const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "exp-")), "venues.json");
    await load().exportOffline(store, out, "2026-11-16T00:00:00.000Z");
    const j = JSON.parse(fs.readFileSync(out, "utf8"));
    expect(j.generatedAt).toBe("2026-11-16T00:00:00.000Z");
    expect(Array.isArray(j.venues)).toBe(true);
    expect(j.venues[0].id).toBe("x");
    expect(Array.isArray(j.venues[0].facts)).toBe(true);
  });

  it("pickStore is offline without SUPABASE_SECRET_KEY, seeded from venues.json", async () => {
    const { store, mode } = await load().pickStore({});
    expect(mode).toBe("offline");
    const venues = await store.allVenues();
    expect(venues.some((v: any) => v.id === "boston-common")).toBe(true);
  });
});
