/** @jest-environment node */
import fs from "fs";
import path from "path";

const root = path.join(__dirname, "..", "..");
const out = JSON.parse(
  fs.readFileSync(path.join(root, "src", "db", "seed", "ai", "venues.json"), "utf8"),
);
const venues: any[] = out.venues;
const URBN = "https://urbnparks.com/";

const ORIGINAL_IDS = [
  "bcyf-tobin", "bcyf-hyde-park", "bcyf-paris-street-pool", "bcyf-gallivan",
  "bcyf-mattahunt", "bcyf-curtis-hall", "bcyf-blackstone", "bcyf-hennigan",
  "bcyf-condon", "bcyf-shelburne", "bcyf-flaherty-pool", "boston-common",
  "franklin-park", "somerville-recreation",
];

const allFacts = venues.flatMap((v) => (v.facts ?? []).map((f: any) => ({ v, f })));
const urbnFacts = allFacts.filter(({ f }) => String(f.sourceUrl ?? "").startsWith(URBN));

describe("catalog run (urbnparks.com crawl)", () => {
  it("has at least 20 venues with unique ids", () => {
    expect(venues.length).toBeGreaterThanOrEqual(20);
    expect(new Set(venues.map((v) => v.id)).size).toBe(venues.length);
  });

  it("has at least 8 venues with an urbnparks fact or source", () => {
    const n = venues.filter(
      (v) =>
        (v.facts ?? []).some((f: any) => String(f.sourceUrl ?? "").startsWith(URBN)) ||
        (v.sources ?? []).some((s: any) => String(s.url ?? "").startsWith(URBN)),
    ).length;
    expect(n).toBeGreaterThanOrEqual(8);
  });

  it("gives every venue a name, address and Boston-area coordinates", () => {
    for (const v of venues) {
      expect(typeof v.name === "string" && v.name.trim().length > 0).toBe(true);
      expect(typeof v.address === "string" && v.address.trim().length > 0).toBe(true);
      expect(typeof v.lat).toBe("number");
      expect(typeof v.lng).toBe("number");
      expect(v.lat).toBeGreaterThanOrEqual(42.2);
      expect(v.lat).toBeLessThanOrEqual(42.45);
      expect(v.lng).toBeGreaterThanOrEqual(-71.2);
      expect(v.lng).toBeLessThanOrEqual(-70.95);
    }
  });

  it("limits urbnparks facts to parser lighting yes/no or toilets no", () => {
    for (const { f } of urbnFacts) {
      expect(f.method).toBe("parser");
      expect(f.sourceName).toBe("urbnparks.com");
      const ok =
        (f.field === "lighting" && (f.value === "yes" || f.value === "no")) ||
        (f.field === "toilets" && f.value === "no");
      expect(ok).toBe(true);
      expect(/^(Lights:|Restrooms:)/.test(String(f.quote))).toBe(true);
    }
  });

  it("never yields an urbnparks accessibility yes besides lighting", () => {
    for (const { f } of allFacts) {
      if (f.value === "yes" && f.field !== "lighting") {
        expect(String(f.sourceUrl ?? "").startsWith(URBN)).toBe(false);
      }
    }
  });

  it("still contains the 14 original venues", () => {
    const ids = venues.map((v) => v.id);
    for (const id of ORIGINAL_IDS) expect(ids).toContain(id);
  });

  it("keeps the boston-common AI lighting fact", () => {
    const bc = venues.find((v) => v.id === "boston-common");
    expect(bc).toBeDefined();
    const f = (bc.facts ?? []).find(
      // Gemini may quote another sentence of the same page on a re-read; the fact itself must stay.
      (x: any) =>
        x.field === "lighting" &&
        x.value === "yes" &&
        typeof x.sourceUrl === "string" &&
        x.sourceUrl.startsWith("https://app.tenniscity.org/") &&
        typeof x.quote === "string" &&
        x.quote.length > 0,
    );
    expect(f).toBeDefined();
  });

  it("has a valid ISO generatedAt", () => {
    expect(typeof out.generatedAt).toBe("string");
    expect(Number.isNaN(Date.parse(out.generatedAt))).toBe(false);
    expect(new Date(out.generatedAt).toISOString().slice(0, 10)).toBe(out.generatedAt.slice(0, 10));
  });
});
