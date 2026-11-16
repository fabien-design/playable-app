import { buildExtractionPrompt, parseExtraction } from "@/ai/extraction";
import { PICTOGRAM_KEYS, SPORT_KEYS } from "@/domain/catalog";

const SRC = "The court is open daily.  Entrance is step-free.\nToilets are NOT accessible.";

function venue(extra: Record<string, unknown> = {}) {
  return { name: "Test Court", sports: ["basketball"], facts: [], events: [], ...extra };
}
function fact(extra: Record<string, unknown> = {}) {
  return { field: "entrance", value: "yes", confidence: 0.8, quote: "Entrance is step-free", ...extra };
}

describe("buildExtractionPrompt", () => {
  const p = buildExtractionPrompt();
  it("returns a non-empty string", () => {
    expect(typeof p === "string" && p.length > 0).toBe(true);
  });
  it("mentions every pictogram key", () => {
    expect(PICTOGRAM_KEYS.every((k) => p.includes(k))).toBe(true);
  });
  it("mentions the hours field key", () => {
    expect(p.includes("hours")).toBe(true);
  });
  it("mentions every sport key", () => {
    expect(SPORT_KEYS.every((k) => p.includes(k))).toBe(true);
  });
  it("requires verbatim quotes", () => {
    expect(/verbatim/i.test(p)).toBe(true);
  });
  it("forbids inferring accessibility", () => {
    expect(/never infer/i.test(p)).toBe(true);
  });
});

describe("parseExtraction", () => {
  it("returns an object with a venues array for a valid input", () => {
    const r = parseExtraction({ venues: [venue()] }, SRC);
    expect(Array.isArray(r.venues) && r.venues.length === 1).toBe(true);
  });
  it.each([null, undefined, "text", 42, []])("returns empty venues for non-object %p", (raw) => {
    expect(parseExtraction(raw, SRC)).toEqual({ venues: [] });
  });
  it("does not throw on garbage nested values", () => {
    const raw = { venues: [null, 3, { name: "A", sports: "x", facts: [null, 1], events: {} }] };
    expect(() => parseExtraction(raw, SRC)).not.toThrow();
  });
  it("drops unknown sports", () => {
    const r = parseExtraction({ venues: [venue({ sports: ["basketball", "quidditch"] })] }, SRC);
    expect(r.venues[0].sports).toEqual(["basketball"]);
  });
  it("drops facts with unknown fields", () => {
    const r = parseExtraction({ venues: [venue({ facts: [fact({ field: "teleporter" })] })] }, SRC);
    expect(r.venues[0].facts).toHaveLength(0);
  });
  it("keeps a valid fact", () => {
    const r = parseExtraction({ venues: [venue({ facts: [fact()] })] }, SRC);
    expect(r.venues[0].facts).toHaveLength(1);
  });
  it("clamps confidence above 1 to 1", () => {
    const r = parseExtraction({ venues: [venue({ facts: [fact({ confidence: 7 })] })] }, SRC);
    expect(r.venues[0].facts[0].confidence).toBe(1);
  });
  it("clamps negative confidence to 0", () => {
    const r = parseExtraction({ venues: [venue({ facts: [fact({ confidence: -3 })] })] }, SRC);
    expect(r.venues[0].facts[0].confidence).toBe(0);
  });
  it("drops a fact whose quote is not in the source", () => {
    const r = parseExtraction({ venues: [venue({ facts: [fact({ quote: "There is a ramp" })] })] }, SRC);
    expect(r.venues[0].facts).toHaveLength(0);
  });
  it("matches quotes case-insensitively", () => {
    const r = parseExtraction({ venues: [venue({ facts: [fact({ quote: "ENTRANCE IS STEP-FREE" })] })] }, SRC);
    expect(r.venues[0].facts).toHaveLength(1);
  });
  it("matches quotes whitespace-insensitively", () => {
    const q = "open   daily.\n Entrance";
    const r = parseExtraction({ venues: [venue({ facts: [fact({ quote: q })] })] }, SRC);
    expect(r.venues[0].facts).toHaveLength(1);
  });
  it("keeps a valid OSM openingHours string", () => {
    const r = parseExtraction({ venues: [venue({ openingHours: "Mo-Fr 06:00-22:00; Sa,Su 08:00-20:00" })] }, SRC);
    expect(r.venues[0].openingHours).toBe("Mo-Fr 06:00-22:00; Sa,Su 08:00-20:00");
  });
  it("drops unreadable openingHours", () => {
    const r = parseExtraction({ venues: [venue({ openingHours: "whenever the owner feels like it" })] }, SRC);
    expect(r.venues[0].openingHours).toBeUndefined();
  });
  it("drops venues with an empty name", () => {
    const r = parseExtraction({ venues: [venue({ name: "   " })] }, SRC);
    expect(r.venues).toHaveLength(0);
  });
  it("drops venues without a name", () => {
    const r = parseExtraction({ venues: [venue({ name: undefined })] }, SRC);
    expect(r.venues).toHaveLength(0);
  });
  it("keeps an event with a title and ISO startsAt", () => {
    const ev = { title: "Open run", startsAt: "2026-11-14T15:00:00.000Z" };
    const r = parseExtraction({ venues: [venue({ events: [ev] })] }, SRC);
    expect(r.venues[0].events).toHaveLength(1);
  });
  it("drops an event with an invalid startsAt", () => {
    const ev = { title: "Open run", startsAt: "next saturday" };
    const r = parseExtraction({ venues: [venue({ events: [ev] })] }, SRC);
    expect(r.venues[0].events).toHaveLength(0);
  });
  it("drops an event without a title", () => {
    const ev = { startsAt: "2026-11-14T15:00:00.000Z" };
    const r = parseExtraction({ venues: [venue({ events: [ev] })] }, SRC);
    expect(r.venues[0].events).toHaveLength(0);
  });
});
