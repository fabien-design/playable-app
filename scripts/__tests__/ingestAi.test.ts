/** @jest-environment node */
import * as fs from "fs";
import * as path from "path";
import { createMemoryStore, type CatalogStore } from "../catalog/store";
import { slugId } from "../catalog/match";
import { parseParkPage } from "../urbn/parse";

const FIX = path.resolve(__dirname, "..", "fixtures", "urbn");
const read = (f: string) => fs.readFileSync(path.join(FIX, f), "utf8");
const LIST_URL = "https://urbnparks.com/boston/basketball-parks-boston/";
const POLCARI_URL = "https://urbnparks.com/boston/polcari-park/";
const PAGES: Record<string, string> = {
  [LIST_URL]: read("list.html"),
  [POLCARI_URL]: read("polcari.html"),
  "https://urbnparks.com/boston/smith-playground/": read("smith-playground.html"),
  "https://urbnparks.com/boston/malcolm-x-park/": read("malcolm-x-park.html"),
};
const NOW = new Date("2026-11-16T12:00:00Z");
const TENNIS_URL = "https://outdoors.cometoboston.com/free-tennis-courst-in-boston";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const load = (): any => require("../ingest");

const fact = (field: string, value: string, quote: string) => ({ field, value, confidence: 0.9, quote });

function tennisExtract(calls: string[]) {
  return async () => {
    calls.push("extract");
    return {
      venues: [
        {
          name: "Oxford Street Courts",
          address: "85 Oxford St, Cambridge, MA",
          sports: ["tennis"],
          facts: [fact("lighting", "yes", "4 ( 4 Lighted)")],
          events: [],
        },
        { name: "Existing Tennis Park", sports: ["tennis"], facts: [fact("lighting", "no", "No Lighting")], events: [] },
        { name: "Ghost Courts", address: "1 Nowhere Rd", sports: ["tennis"], facts: [], events: [] },
      ],
    };
  };
}

async function runPage() {
  const store = createMemoryStore();
  await store.upsertVenue({ id: "existing-tennis-park", name: "Existing Tennis Park", lat: 42.3, lng: -71.1, sports: [] });
  const calls: string[] = [];
  const queries: string[] = [];
  const deps = {
    store,
    now: NOW,
    fetchPage: async () => "<html><body>4 ( 4 Lighted) tennis page</body></html>",
    extract: tennisExtract(calls),
    geocode: async (q: string) => {
      queries.push(q);
      return /Ghost|Nowhere/.test(q) ? null : { lat: 42.37, lng: -71.1 };
    },
    aiGate: {
      wait: async () => {
        calls.push("wait");
      },
    },
  };
  const s = await load().runListPage(TENNIS_URL, deps);
  return { s, store, calls, queries };
}

describe("runListPage", () => {
  it("exports runListPage, makeAiGate, aiLimitFrom, pageArgs", () => {
    const m = load();
    expect(typeof m.runListPage).toBe("function");
    expect(typeof m.makeAiGate).toBe("function");
    expect(typeof m.aiLimitFrom).toBe("function");
    expect(typeof m.pageArgs).toBe("function");
  });

  it("summary: 3 venues, one created, one enriched, one notFound", async () => {
    const { s } = await runPage();
    expect(s.venues).toBe(3);
    expect(s.created.length).toBe(1);
    expect(s.enriched.includes("existing-tennis-park")).toBe(true);
    expect(s.notFound.length).toBe(1);
  });

  it("creates the first venue at the geocoded point with address and AI fact", async () => {
    const { store } = await runPage();
    const v = (await store.allVenues()).find((x) => /Oxford/.test(x.name))!;
    expect(v.lat).toBe(42.37);
    expect(v.lng).toBe(-71.1);
    expect(v.address).toBe("85 Oxford St, Cambridge, MA");
    const f = (await store.allFacts()).find((x) => x.venueId === v.id && x.field === "lighting")!;
    expect(f.value).toBe("yes");
    expect(f.method).toBe("ai");
    expect(f.sourceUrl).toBe(TENNIS_URL);
    expect(f.sourceName).toBe("outdoors.cometoboston.com");
    expect(f.quote).toBe("4 ( 4 Lighted)");
  });

  it("enriches existing venue without duplicate; notFound venue not stored", async () => {
    const { store } = await runPage();
    const venues = await store.allVenues();
    expect(venues.filter((v) => /Existing Tennis/i.test(v.name)).length).toBe(1);
    const facts = await store.allFacts();
    expect(facts.some((f) => f.venueId === "existing-tennis-park" && f.field === "lighting")).toBe(true);
    expect(venues.some((v) => /Ghost/.test(v.name))).toBe(false);
  });

  it("records the page, geocodes by ADDRESS first, gate waits once before extract", async () => {
    const { store, queries, calls } = await runPage();
    expect((await store.pagesDue([TENNIS_URL], NOW, 2)).length).toBe(0);
    expect(/85 Oxford St/.test(queries[0])).toBe(true);
    expect(calls.filter((c) => c === "wait").length).toBe(1);
    expect(calls.indexOf("wait") < calls.indexOf("extract")).toBe(true);
  });
});

describe("runUrbnCrawl with AI", () => {
  const polcariName = () => parseParkPage(PAGES[POLCARI_URL], POLCARI_URL)!.name;
  function deps(store: CatalogStore, withAi: boolean) {
    const base: Record<string, unknown> = {
      store,
      now: NOW,
      sleep: async () => {},
      fetchPage: async (url: string) => PAGES[url] ?? "<html><body>no info</body></html>",
      geocode: async () => ({ lat: 42.33, lng: -71.08 }),
    };
    if (withAi) {
      base.aiGate = { wait: async () => {} };
      base.extract = async (text: string) => ({
        venues: /Lights:\s*Yes/.test(text) && /polcari/i.test(text)
          ? [{ name: polcariName(), sports: ["basketball"], facts: [fact("lighting", "yes", "Lights: Yes")], events: [] }]
          : [],
      });
    }
    return base;
  }
  const lightingOf = async (store: CatalogStore) => {
    const id = slugId(polcariName());
    return (await store.allFacts()).filter((f) => f.venueId === id && f.field === "lighting");
  };

  it("with extract: Polcari has an ai and a parser lighting fact", async () => {
    const store = createMemoryStore();
    await load().runUrbnCrawl(deps(store, true));
    const l = await lightingOf(store);
    expect(l.length).toBe(2);
    expect(l.some((f) => f.method === "ai")).toBe(true);
    expect(l.some((f) => f.method === "parser")).toBe(true);
  });

  it("without extract: parser-only, one lighting fact", async () => {
    const store = createMemoryStore();
    await load().runUrbnCrawl(deps(store, false));
    const l = await lightingOf(store);
    expect(l.length).toBe(1);
    expect(l[0].method).toBe("parser");
  });
});

describe("makeAiGate", () => {
  it("first wait immediate, then spaced by minGapMs on a fake clock", async () => {
    let t = 1000;
    const sleeps: number[] = [];
    const gate = load().makeAiGate({
      minGapMs: 4500,
      limit: 10,
      now: () => t,
      sleep: async (ms: number) => {
        sleeps.push(ms);
        t += ms;
      },
    });
    await gate.wait();
    expect(sleeps.length).toBe(0);
    await gate.wait();
    expect(sleeps.length).toBe(1);
    expect(sleeps[0] >= 4500).toBe(true);
    t += 10000;
    await gate.wait();
    expect(sleeps.length).toBe(1);
  });

  it("signals the budget is spent after limit calls", async () => {
    let t = 0;
    const gate = load().makeAiGate({
      minGapMs: 0,
      limit: 2,
      now: () => t,
      sleep: async (ms: number) => {
        t += ms;
      },
    });
    await gate.wait();
    await gate.wait();
    let spent = false;
    try {
      const r = await gate.wait();
      spent = r !== undefined && r !== true;
    } catch {
      spent = true;
    }
    expect(spent).toBe(true);
  });
});

describe("aiLimitFrom / pageArgs", () => {
  it("aiLimitFrom default 30 and --ai-limit 5", () => {
    const m = load();
    expect(m.aiLimitFrom([], {})).toBe(30);
    expect(m.aiLimitFrom(["--ai-limit", "5"], {})).toBe(5);
  });
  it("pageArgs collects every --page value", () => {
    expect(load().pageArgs(["--page", "a", "--page", "b"])).toEqual(["a", "b"]);
    expect(load().pageArgs(["--other", "x"])).toEqual([]);
  });
});
