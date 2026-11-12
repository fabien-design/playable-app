/** @jest-environment node */
import { spawnSync } from "child_process";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { AiError, clearAiCache } from "@/ai/gemini";
import { clearAiLog } from "@/ai/log";
import { extractFromText } from "@/ai/extract";

const META = { sourceUrl: "https://example.org/p", sourceName: "Example" };
const reply = (content: unknown) =>
  ({
    ok: true,
    status: 200,
    json: async () => ({
      candidates: [{ content: { role: "model", parts: [{ text: JSON.stringify(content) }] } }],
    }),
  }) as unknown as Response;

beforeEach(() => {
  clearAiCache();
  clearAiLog();
});

describe("extractFromText empty guard", () => {
  it("throws AiError reason 'empty' without calling fetch when text < 200 non-space chars", async () => {
    const fetch = jest.fn();
    const short = "Just a moment... " + "x ".repeat(20);
    await expect(extractFromText(short, META, { fetch, apiKey: "K" })).rejects.toMatchObject({
      reason: "empty",
    });
    await expect(extractFromText(short, META, { fetch, apiKey: "K" })).rejects.toBeInstanceOf(AiError);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("does not count whitespace toward the 200 characters", async () => {
    const fetch = jest.fn();
    const padded = ("a" + " ".repeat(20)).repeat(100); // 100 non-space chars
    await expect(extractFromText(padded, META, { fetch, apiKey: "K" })).rejects.toMatchObject({
      reason: "empty",
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("calls fetch once for a 300-char text", async () => {
    const fetch = jest.fn().mockResolvedValue(reply({ venues: [] }));
    const text = "Fictional Court is open daily. ".repeat(12); // > 300 chars
    await extractFromText(text, META, { fetch, apiKey: "K" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

/**
 * FIXTURE CONTRACT (implementer owns fixtures): scripts/fixtures/pages/<venueId>/<index>.html
 * for the FIRST venue's FIRST html page in scripts/sources.json is a ~200-byte
 * Incapsula-like stub (HTTP 200, no real text). The flagged BCYF Aquatics page keeps
 * a real fixture and its answer so facts land on its venue.
 */
describe("ingest blocked-page guard (fixture mode)", () => {
  jest.setTimeout(120000);
  const ROOT = path.resolve(__dirname, "..", "..");
  const sources: any[] = JSON.parse(fs.readFileSync(path.join(ROOT, "scripts", "sources.json"), "utf8"));

  const first = sources[0];
  const stubIndex = first.pages.findIndex((p: any) => p.kind === "html");
  const stubUrl: string = first.pages[stubIndex].url;
  const flaggedVenue = sources.find((s) => s.pages.some((p: any) => p.ai === true));

  it("the first venue's first html fixture is a short stub", () => {
    const f = path.join(ROOT, "scripts", "fixtures", "pages", first.id, `${stubIndex}.html`);
    expect(fs.statSync(f).size).toBeLessThan(400);
  });

  it("warns 'blocked or empty page' with the url and still lands facts on the flagged venue", () => {
    const outFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "stub-")), "venues.json");
    const r = spawnSync(process.execPath, [require.resolve("tsx/cli"), "scripts/ingest.ts"], {
      cwd: ROOT,
      encoding: "utf8",
      env: { ...process.env, INGEST_FIXTURES: "1", INGEST_OUT: outFile, EXPO_PUBLIC_GEMINI_API_KEY: "" },
    });
    const output = `${r.stdout ?? ""}${r.stderr ?? ""}`;
    expect(r.status).toBe(0);
    const warnLine = output.split(/\r?\n/).find((l) => l.includes("blocked or empty page") && l.includes(stubUrl));
    expect(warnLine).toBeDefined();
    const out = JSON.parse(fs.readFileSync(outFile, "utf8"));
    const withFacts = out.venues.filter((v: any) => v.facts?.length > 0);
    expect(withFacts).toHaveLength(1);
    expect(withFacts[0].id).toBe(flaggedVenue.id);
  });
});
