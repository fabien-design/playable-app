/** @jest-environment node */
import * as fs from "fs";
import * as path from "path";
import { buildExtractionPrompt, parseExtraction } from "@/ai/extraction";
import { parseHours } from "@/domain/hours";

const sources: any[] = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "..", "sources.json"), "utf8"),
);
const flagged = sources.flatMap((s) => s.pages.filter((p: any) => p.ai === true));

describe("sources.json ai flag", () => {
  it("flags exactly one page", () => {
    expect(flagged).toHaveLength(1);
  });
  it("flags an html page", () => {
    expect(flagged[0].kind).toBe("html");
  });
  it("flags the Tennis City Boston guide on the Boston Common venue", () => {
    const venue = sources.find((s) => s.pages.some((p: any) => p.ai === true));
    expect(venue.id).toContain("boston-common");
    expect(flagged[0].url).toBe("https://app.tenniscity.org/city/Boston_MA");
  });
});

function extract(openingHours: string) {
  const raw = {
    venues: [{ name: "X", sports: [], openingHours, facts: [], events: [] }],
    events: [],
    facts: [],
  };
  const out: any = parseExtraction(raw, "X " + openingHours);
  return out.venues[0]?.openingHours;
}

describe("parseExtraction opening hours", () => {
  it("rewrites ', ' separated rules with '; '", () => {
    const h = extract("Mo-Fr 08:00-21:00, Sa 09:00-17:00");
    expect(h).toBe("Mo-Fr 08:00-21:00; Sa 09:00-17:00");
    expect(parseHours(h).kind).not.toBe("unknown");
  });
  it("keeps 24/7", () => {
    expect(extract("24/7")).toBe("24/7");
  });
  it("keeps Mo-Su 06:00-22:00", () => {
    expect(extract("Mo-Su 06:00-22:00")).toBe("Mo-Su 06:00-22:00");
  });
});

describe("buildExtractionPrompt", () => {
  it("mentions rules are separated by '; '", () => {
    expect(buildExtractionPrompt()).toContain("; ");
  });
});
