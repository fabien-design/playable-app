/** @jest-environment node */
import * as fs from "fs";
import * as path from "path";
import { createMemoryStore } from "../catalog/store";
import { parkQuery, slugId } from "../catalog/match";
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
const NOW = new Date("2026-11-16T14:00:00Z");
const polcari = parseParkPage(PAGES[POLCARI_URL], POLCARI_URL)!;
const LABEL = "Polcari Playground, North End, Boston, MA, USA";

async function crawl(geo: (q: string) => unknown) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { runUrbnCrawl } = require("../ingest");
  const store = createMemoryStore();
  await runUrbnCrawl({
    store,
    now: NOW,
    sleep: async () => {},
    fetchPage: async (url: string) => PAGES[url] ?? "<html><body>no info</body></html>",
    geocode: async (q: string) => geo(q),
  });
  return store.allVenues();
}

describe("crawl address", () => {
  it("uses the geocoder label as the address when present", async () => {
    const pq = parkQuery(polcari.name, polcari.neighborhood);
    const venues = await crawl((q) =>
      q === pq || /Polcari/.test(q) ? { lat: 42.36, lng: -71.05, label: LABEL } : { lat: 42.33, lng: -71.08 },
    );
    const v = venues.find((x: any) => x.id === slugId(polcari.name));
    expect(v?.address === LABEL).toBe(true);
  });

  it("falls back to '<neighborhood>, Boston, MA' without a label", async () => {
    const venues = await crawl(() => ({ lat: 42.33, lng: -71.08 }));
    const v = venues.find((x: any) => x.id === slugId(polcari.name));
    expect(polcari.neighborhood).toBe("Downtown Boston");
    expect(v?.address === "Downtown, Boston, MA").toBe(true);
  });

  it("gives every created venue a non-empty address", async () => {
    const venues = await crawl(() => ({ lat: 42.33, lng: -71.08 }));
    expect(venues.length > 0).toBe(true);
    expect(venues.every((x: any) => typeof x.address === "string" && x.address.trim().length > 0)).toBe(true);
  });
});
