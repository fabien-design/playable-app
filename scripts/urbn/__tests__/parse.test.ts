/** @jest-environment node */
import * as fs from "fs";
import * as path from "path";
import { openingHoursFrom, parseParkList, parseParkPage, toFacts } from "../parse";

const dir = path.join(__dirname, "..", "..", "fixtures", "urbn");
const read = (f: string) => fs.readFileSync(path.join(dir, f), "utf8");
const BASE = "https://urbnparks.com/boston/";
const url = (slug: string) => `${BASE}${slug}/`;

const list = read("list.html");
const polcari = parseParkPage(read("polcari.html"), url("polcari-park"));
const smith = parseParkPage(read("smith-playground.html"), url("smith-playground"));
const malcolm = parseParkPage(read("malcolm-x-park.html"), url("malcolm-x-park"));

describe("parseParkList", () => {
  const links = parseParkList(list);
  it("returns unique absolute boston links", () => {
    expect(links.length).toBeGreaterThan(50);
    expect(new Set(links).size).toBe(links.length);
    expect(links.every((l) => /^https:\/\/urbnparks\.com\/boston\/[^/]+\/$/.test(l))).toBe(true);
  });
  it("contains the known parks", () => {
    expect(links).toEqual(
      expect.arrayContaining([url("polcari-park"), url("smith-playground"), url("malcolm-x-park")]),
    );
  });
});

describe("parseParkPage", () => {
  it("returns null without a Basic Info block", () => {
    expect(parseParkPage(list, BASE)).toBeNull();
  });
  it("parses Polcari", () => {
    expect(polcari).not.toBeNull();
    expect(polcari!.name).toBe("Polcari Playground");
    expect(polcari!.sizeLabel).toBe("Small");
    expect(polcari!.terrain).toBe("Flat");
    expect(polcari!.restrooms).toBe("no");
    expect(polcari!.lights).toBe("yes");
    expect(polcari!.lightsDetail).toBeNull();
    expect(polcari!.sports).toEqual(["basketball"]);
    expect(polcari!.lines).toContain("Lights: Yes");
    expect(polcari!.lines).toContain("Restrooms: No");
  });
  it("parses Smith (Park Size, sports)", () => {
    expect(smith!.name).toBe("Smith Playground");
    expect(smith!.sizeLabel).toBe("15 Acres (Medium)");
    expect(smith!.restrooms).toBe("no");
    expect(smith!.sports).toEqual(
      expect.arrayContaining(["basketball", "running", "skateboarding", "fitness"]),
    );
    expect(smith!.sports).not.toContain("softball");
    expect(new Set(smith!.sports).size).toBe(smith!.sports.length);
    const bb = smith!.amenities.find((a) => /^Basketball Courts/.test(a.label));
    expect(bb?.count).toBe(2);
  });
  it("parses Malcolm X (Size, lights detail)", () => {
    expect(malcolm!.name).toBe("Malcolm X Park");
    expect(malcolm!.sizeLabel).toBe("15 Acres (Medium)");
    expect(malcolm!.terrain).toBe("Some Hills");
    expect(malcolm!.hoursText).toBe("24 hours");
    expect(malcolm!.restrooms).toBe("yes");
    expect(malcolm!.lights).toBe("yes");
    expect(malcolm!.lightsDetail).toBe("Basketball & Tennis Courts");
    expect(malcolm!.sports).toEqual(expect.arrayContaining(["basketball", "tennis"]));
    expect(malcolm!.sports).not.toContain("softball");
  });
});

describe("toFacts", () => {
  it("Polcari: lighting yes and toilets no with exact quotes", () => {
    const facts = toFacts(polcari!, url("polcari-park"));
    expect(facts).toEqual(
      expect.arrayContaining([
        {
          field: "lighting",
          value: "yes",
          quote: "Lights: Yes",
          sourceUrl: url("polcari-park"),
          sourceName: "urbnparks.com",
          method: "parser",
        },
        {
          field: "toilets",
          value: "no",
          quote: "Restrooms: No",
          sourceUrl: url("polcari-park"),
          sourceName: "urbnparks.com",
          method: "parser",
        },
      ]),
    );
    expect(facts.every((f) => ["lighting", "toilets"].includes(f.field))).toBe(true);
  });
  it("Smith: toilets no", () => {
    const facts = toFacts(smith!, url("smith-playground"));
    expect(facts.find((f) => f.field === "toilets")?.value).toBe("no");
  });
  it("Malcolm X: no toilets fact when Restrooms: Yes", () => {
    const facts = toFacts(malcolm!, url("malcolm-x-park"));
    expect(facts.some((f) => f.field === "toilets")).toBe(false);
    expect(facts.find((f) => f.field === "lighting")?.value).toBe("yes");
    expect(facts.every((f) => f.field === "lighting")).toBe(true);
  });
});

describe("openingHoursFrom", () => {
  it("maps hours text", () => {
    expect(openingHoursFrom("24 hours")).toBe("24/7");
    expect(openingHoursFrom("N/A")).toBeNull();
    expect(openingHoursFrom(null)).toBeNull();
  });
});
