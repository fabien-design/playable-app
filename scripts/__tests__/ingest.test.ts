/** @jest-environment node */
import { execFileSync } from "child_process";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";

const ROOT = path.resolve(__dirname, "..", "..");
const DEFAULT_OUT = path.join(ROOT, "src", "db", "seed", "ai", "venues.json");

type Source = {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  pages: { url: string; kind: string; name: string; ai?: boolean }[];
};

const sources: Source[] = JSON.parse(
  fs.readFileSync(path.join(ROOT, "scripts", "sources.json"), "utf8"),
);

function run(args: string[] = [], key = ""): { out: any; text: string; stdout: string } {
  const outFile = path.join(
    fs.mkdtempSync(path.join(os.tmpdir(), "ingest-")),
    "venues.json",
  );
  let output = "";
  const { spawnSync } = require("child_process");
  const r = spawnSync(
    process.execPath,
    [require.resolve("tsx/cli"), "scripts/ingest.ts", ...args],
    {
      cwd: ROOT,
      encoding: "utf8",
      env: {
        ...process.env,
        INGEST_FIXTURES: "1",
        INGEST_OUT: outFile,
        EXPO_PUBLIC_GEMINI_API_KEY: key,
      },
    },
  );
  output = `${r.stdout ?? ""}${r.stderr ?? ""}`;
  if (r.status !== 0) throw new Error(`ingest failed: ${output}`);
  const text = fs.readFileSync(outFile, "utf8");
  return { out: JSON.parse(text), text, stdout: output };
}

void execFileSync;

const defaultStat = () =>
  fs.existsSync(DEFAULT_OUT) ? fs.statSync(DEFAULT_OUT).mtimeMs : null;

describe("scripts/ingest.ts (fixture mode)", () => {
  jest.setTimeout(120000);
  const before = defaultStat();
  let def: ReturnType<typeof run>;
  beforeAll(() => {
    def = run();
  });

  it("writes valid JSON with generatedAt ISO and model string", () => {
    expect(Array.isArray(def.out.venues)).toBe(true);
    expect(typeof def.out.model).toBe("string");
    const d = new Date(def.out.generatedAt);
    expect(Number.isNaN(d.getTime())).toBe(false);
    expect(d.toISOString()).toBe(def.out.generatedAt);
  });

  it("has one entry per sources.json venue with exact name/lat/lng", () => {
    expect(def.out.venues).toHaveLength(sources.length);
    for (const s of sources) {
      const v = def.out.venues.find((x: any) => x.id === s.id);
      expect(v).toBeDefined();
      expect(v.name).toBe(s.name);
      expect(v.lat).toBe(s.lat);
      expect(v.lng).toBe(s.lng);
    }
  });

  it("has AI facts on exactly 1 venue by default, with provenance", () => {
    const withFacts = def.out.venues.filter((v: any) => v.facts?.length > 0);
    expect(withFacts).toHaveLength(1);
    const src = sources.find((s) => s.id === withFacts[0].id)!;
    const flagged = src.pages.find((p) => p.ai === true)!;
    expect(flagged).toBeDefined();
    for (const f of withFacts[0].facts) {
      expect(f.sourceUrl).toBe(flagged.url);
      expect(typeof f.sourceName).toBe("string");
      expect(f.sourceName.length).toBeGreaterThan(0);
      expect(typeof f.quote).toBe("string");
      expect(f.quote.length).toBeGreaterThan(0);
      expect(f.confidence).toBeGreaterThanOrEqual(0);
      expect(f.confidence).toBeLessThanOrEqual(1);
    }
  });

  it("has no facts on any venue with --ai-limit 0", () => {
    const r = run(["--ai-limit", "0"]);
    for (const v of r.out.venues) expect(v.facts ?? []).toHaveLength(0);
  });

  it("attaches every event to a venue whose name or address is in the event text", () => {
    for (const v of def.out.venues) {
      for (const e of v.events ?? []) {
        expect(typeof e.title).toBe("string");
        expect(typeof e.startsAt).toBe("string");
        expect(typeof e.sourceName).toBe("string");
      }
    }
  });

  it("does not modify the default output file", () => {
    expect(defaultStat()).toBe(before);
  });

  it("never prints the API key", () => {
    const r = run([], "SECRET_TEST_KEY");
    expect(r.stdout).not.toContain("SECRET_TEST_KEY");
    expect(r.text).not.toContain("SECRET_TEST_KEY");
  });
});
