/** @jest-environment node */
import fs from "fs";
import path from "path";
import { parseHours } from "@/domain/hours";

const root = path.join(__dirname, "..", "..");
const read = (...p: string[]) => JSON.parse(fs.readFileSync(path.join(root, ...p), "utf8"));
const out = read("src", "db", "seed", "ai", "venues.json");
const sources: any[] = read("scripts", "sources.json");
const venues: any[] = out.venues;

function miles(aLat: number, aLng: number, bLat: number, bLng: number) {
  const r = 3958.8;
  const toR = (d: number) => (d * Math.PI) / 180;
  const dLat = toR(bLat - aLat);
  const dLng = toR(bLng - aLng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toR(aLat)) * Math.cos(toR(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(h));
}
const src = (id: string) => sources.find((s) => s.id === id);

describe("generated AI venues.json", () => {
  it("has the same venues as sources.json (at least 10) with identical base fields", () => {
    expect(venues.length).toBeGreaterThanOrEqual(10);
    for (const s of sources) expect(venues.some((v) => v.id === s.id)).toBe(true);
    for (const s of sources) {
      const v = venues.find((x) => x.id === s.id);
      expect({ n: v.name, a: v.address, la: v.lat, ln: v.lng, sp: v.sports }).toEqual({
        n: s.name, a: s.address, la: s.lat, ln: s.lng, sp: s.sports,
      });
    }
  });

  it("keeps every venue within 25 miles of downtown Boston", () => {
    for (const v of venues) {
      expect(miles(42.3601, -71.0589, v.lat, v.lng)).toBeLessThanOrEqual(25);
    }
  });

  it("has at least 1 venue with at least 1 AI fact", () => {
    expect(venues.some((v) => v.facts.length >= 1)).toBe(true);
  });

  it("has valid facts with quotes and known source urls", () => {
    for (const v of venues) {
      const urls = src(v.id)?.pages.map((p: any) => p.url) ?? [];
      for (const f of v.facts) {
        expect(typeof f.quote).toBe("string");
        expect(f.quote.trim().length).toBeGreaterThan(0);
        if (f.confidence !== undefined) {
          expect(f.confidence).toBeGreaterThanOrEqual(0);
          expect(f.confidence).toBeLessThanOrEqual(1);
        }
        expect(["yes", "partial", "no"]).toContain(f.value);
        expect(urls.includes(f.sourceUrl) || f.sourceUrl.startsWith("https://urbnparks.com/")).toBe(true);
      }
    }
  });

  it("has facts on at most 1 venue", () => {
    expect(venues.filter((v) => v.facts.some((f: any) => f.method !== "parser")).length).toBeLessThanOrEqual(1);
  });

  it("has openingHours that parseHours can read", () => {
    for (const v of venues) {
      if (v.openingHours) expect(parseHours(v.openingHours).kind).not.toBe("unknown");
    }
  });

  it("has well-formed events", () => {
    for (const v of venues) {
      for (const e of v.events) {
        expect(typeof e.title).toBe("string");
        expect(e.title.trim().length).toBeGreaterThan(0);
        expect(Number.isNaN(Date.parse(e.startsAt))).toBe(false);
        expect(typeof e.sourceName).toBe("string");
        expect(e.sourceName.length).toBeGreaterThan(0);
      }
    }
  });

  it("has a generatedAt within the last 30 days and a model", () => {
    const t = Date.parse(out.generatedAt);
    expect(Number.isNaN(t)).toBe(false);
    const age = Date.now() - t;
    expect(age).toBeGreaterThanOrEqual(-60000);
    expect(age).toBeLessThanOrEqual(30 * 86400000);
    expect(typeof out.model).toBe("string");
    expect(out.model.length).toBeGreaterThan(0);
  });

  it("leaks no API key or email address", () => {
    const text = fs.readFileSync(path.join(root, "src", "db", "seed", "ai", "venues.json"), "utf8");
    expect(text).not.toContain("AIza");
    expect(text).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.-]+/);
  });
});
