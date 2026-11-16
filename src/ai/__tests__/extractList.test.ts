import fs from "fs";
import path from "path";
import { buildExtractionPrompt } from "../extraction";
import { clearAiCache } from "../gemini";
import { clearAiLog } from "../log";
import { extractFromText } from "../extract";
import { htmlToText } from "@/ai/sourceText";

const reply = (content: unknown) =>
  ({
    ok: true,
    status: 200,
    json: async () => ({
      candidates: [{ content: { role: "model", parts: [{ text: JSON.stringify(content) }] } }],
    }),
  }) as unknown as Response;

const META = { sourceUrl: "https://outdoors.cometoboston.com/free-tennis-courst-in-boston", sourceName: "Come to Boston" };
const base = htmlToText(fs.readFileSync(path.join(__dirname, "fixtures", "cometoboston.html"), "utf8"));
let long = base;
while (long.length <= 26000) long += "\n" + base;
const SHORT = base.slice(0, 11000);

const vfact = (name: string, quote: string, field = "hours") => ({
  name,
  sports: [],
  facts: [{ field, value: "yes", confidence: 0.9, quote }],
  events: [],
});

const messageOf = (init: { body: string }) => {
  const b = JSON.parse(init.body);
  return JSON.stringify(b.contents ?? b);
};

beforeEach(() => {
  clearAiCache();
  clearAiLog();
});

describe("fixture and preconditions", () => {
  it("has a long text over 12000 chars and a short one under", () => {
    expect(long.length > 12000).toBe(true);
    expect(SHORT.length <= 12000).toBe(true);
    expect(long.includes("85 Oxford St")).toBe(true);
    expect(long.includes("617-666-3311")).toBe(true);
  });
});

describe("buildExtractionPrompt (list)", () => {
  it("asks for every venue, one entry per venue", () => {
    const p = buildExtractionPrompt().toLowerCase();
    expect(/every venue|each venue/.test(p)).toBe(true);
    expect(/one entry per venue|one venue entry|one entry for each venue|an entry per venue/.test(p)).toBe(true);
  });
});

describe("extractFromText chunking", () => {
  it("makes exactly 1 call for text <= 12000 chars", async () => {
    const fetch = jest.fn().mockResolvedValue(reply({ venues: [] }));
    await extractFromText(SHORT, META, { fetch, apiKey: "K" });
    expect(fetch.mock.calls.length).toBe(1);
  });

  it("splits long text into several calls, sequentially, chunks <= 12000 at line boundaries", async () => {
    let inFlight = 0;
    let overlap = false;
    const bodies: string[] = [];
    const fetch = jest.fn().mockImplementation(async (_u: string, init: { body: string }) => {
      inFlight++;
      if (inFlight > 1) overlap = true;
      bodies.push(init.body);
      await new Promise((r) => setTimeout(r, 5));
      inFlight--;
      return reply({ venues: [] });
    });
    await extractFromText(long, META, { fetch, apiKey: "K" });
    expect(fetch.mock.calls.length >= 3).toBe(true);
    expect(overlap).toBe(false);
    const lines = new Set(long.split("\n").map((l) => l.trim()).filter((l) => l.length > 20));
    for (const raw of bodies) {
      const parts = JSON.parse(raw).contents[0].parts as { text: string }[];
      const msg = parts.map((p) => p.text).join("\n");
      const chunk = msg.split("\n").slice(4).join("\n");
      expect(chunk.length <= 12000).toBe(true);
      const cut = chunk
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => l.length > 20)
        .filter((l) => !lines.has(l) && !l.startsWith("Source ") && !l.startsWith("Venue hint"));
      expect(cut.length).toBe(0);
    }
  });
});

describe("extractFromText merge", () => {
  it("merges same normalized name, dedupes (field, quote), keeps other venues", async () => {
    let n = 0;
    const fetch = jest.fn().mockImplementation(async () => {
      n++;
      if (n === 1)
        return reply({ venues: [vfact("Crosby Park", "Tennis"), vfact("Tenean Beach", "Free Public")] });
      if (n === 2)
        return reply({
          venues: [
            { ...vfact("CROSBY  park!", "Tennis"), facts: [
              { field: "hours", value: "yes", confidence: 0.9, quote: "Tennis" },
              { field: "hours", value: "yes", confidence: 0.9, quote: "Free Public" },
            ] },
          ],
        });
      return reply({ venues: [] });
    });
    const r = await extractFromText(long, META, { fetch, apiKey: "K" });
    const names = r.venues.map((v) => v.name.toLowerCase().replace(/[^a-z0-9]/g, ""));
    expect(names.filter((x) => x === "crosbypark").length).toBe(1);
    expect(names.includes("teneanbeach")).toBe(true);
    const crosby = r.venues.find((v) => v.name.toLowerCase().replace(/[^a-z0-9]/g, "") === "crosbypark")!;
    const keys = crosby.facts.map((f) => `${f.field}|${f.quote}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.includes("hours|Tennis")).toBe(true);
    expect(keys.includes("hours|Free Public")).toBe(true);
  });

  it("keeps venues coming from different chunks", async () => {
    let n = 0;
    const fetch = jest.fn().mockImplementation(async () => {
      n++;
      if (n === 1) return reply({ venues: [vfact("Crosby Park", "Tennis")] });
      if (n === 2) return reply({ venues: [vfact("Tenean Beach", "Tennis")] });
      return reply({ venues: [] });
    });
    const r = await extractFromText(long, META, { fetch, apiKey: "K" });
    const names = r.venues.map((v) => v.name);
    expect(names.includes("Crosby Park") && names.includes("Tenean Beach")).toBe(true);
  });
});

describe("extractFromText guards per chunk", () => {
  it("drops facts whose quote is not in the source", async () => {
    const fetch = jest
      .fn()
      .mockImplementation(async () => reply({ venues: [vfact("Crosby Park", "invented sentence nowhere")] }));
    const r = await extractFromText(long, META, { fetch, apiKey: "K" });
    expect(r.venues.every((v) => v.facts.length === 0)).toBe(true);
  });

  it("never sends phone numbers but sends the public address", async () => {
    const fetch = jest.fn().mockResolvedValue(reply({ venues: [] }));
    await extractFromText(long, META, { fetch, apiKey: "K" });
    const bodies = fetch.mock.calls.map((c) => c[1].body as string);
    expect(bodies.length > 1).toBe(true);
    expect(bodies.some((b) => b.includes("617-666-3311"))).toBe(false);
    expect(bodies.some((b) => b.includes("85 Oxford St"))).toBe(true);
  });
});
