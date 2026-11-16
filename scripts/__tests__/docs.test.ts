/** @jest-environment node */
import * as fs from "fs";
import * as path from "path";

const root = path.join(__dirname, "..", "..");
const read = (f: string): string => {
  try {
    return fs.readFileSync(path.join(root, f), "utf8");
  } catch {
    return "";
  }
};
const has = (text: string, s: string): boolean => text.toLowerCase().includes(s.toLowerCase());

const adr = read("docs/adr/0008-real-venues-built-by-ai.md");
const claude = read("CLAUDE.md");
const data = read("docs/DATA.md");
const context = read("CONTEXT.md");
const readme = read("README.md");

describe("ADR-0008", () => {
  test("file exists", () => {
    expect(fs.existsSync(path.join(root, "docs/adr/0008-real-venues-built-by-ai.md"))).toBe(true);
  });
  test.each([
    ["real"],
    ["scripts/sources.json"],
    ["demo"],
    ["quote"],
    ["one page"],
    ["fictional"],
    ["0.8"],
    ["ADR-0003"],
  ])("mentions %s", (k) => {
    expect(has(adr, k)).toBe(true);
  });
  test("mentions the ai source", () => {
    expect(/\bai\b/i.test(adr)).toBe(true);
  });
});

describe("CLAUDE.md", () => {
  test("demo data rule mentions ADR-0008", () => {
    const lines = claude.split("\n").filter((l) => l.includes("Demo data"));
    expect(lines.some((l) => l.includes("ADR-0008"))).toBe(true);
  });
  test("demo data rule mentions real Venues", () => {
    const lines = claude.split("\n").filter((l) => l.includes("Demo data"));
    expect(lines.some((l) => /real/i.test(l))).toBe(true);
  });
  test("old phrase removed", () => {
    expect(claude.includes("Demo data is fictional** (Venue, Player")).toBe(false);
  });
});

describe("DATA.md", () => {
  test.each([
    ["sourceUrl"],
    ["sourceName"],
    ["quote"],
    ["`ai`"],
    ["0.8"],
    ["npm run ingest"],
    ["src/db/seed/ai/venues.json"],
  ])("mentions %s", (k) => {
    expect(data.includes(k)).toBe(true);
  });
});

const noAiHalf = (text: string): boolean =>
  !text.split(/\r?\n/).some((l) => /\bai\b/i.test(l) && l.includes("0.5"));

describe("AI source weight is 0.8", () => {
  test("ADR-0008 has no ai weight of 0.5", () => {
    expect(noAiHalf(adr)).toBe(true);
  });
  test("DATA.md has no ai weight of 0.5", () => {
    expect(noAiHalf(data)).toBe(true);
  });
  test("DATA.md Confidence weights line lists ai 0.8", () => {
    expect(data.split(/\r?\n/).some((l) => /`?ai`? 0\.8/i.test(l))).toBe(true);
  });
});

describe("No claim that Venues are fictional", () => {
  test("CLAUDE.md: fictional+Venue lines also say real", () => {
    const bad = claude
      .split(/\r?\n/)
      .filter((l) => /fictional/i.test(l) && /venue/i.test(l) && !/real/i.test(l));
    expect(bad).toEqual([]);
  });
  test("CLAUDE.md intro no longer says fictional data", () => {
    expect(claude.includes("runs fully on the phone with fictional data")).toBe(false);
  });
  test("DATA.md has no 'All names fictional'", () => {
    expect(has(data, "All names fictional")).toBe(false);
  });
  test("PRODUCT.md has no 'fictional venues'", () => {
    expect(has(read("docs/PRODUCT.md"), "fictional venues")).toBe(false);
  });
  test("ADR-0003 is marked amended by ADR-0008", () => {
    expect(read("docs/adr/0003-local-first-demo-no-backend.md").includes("ADR-0008")).toBe(true);
  });
});

describe("CONTEXT.md", () => {
  test("has Source term", () => {
    expect(context.includes("**Source**:")).toBe(true);
  });
  test("Source term avoids citation", () => {
    const i = context.indexOf("**Source**:");
    const rest = i >= 0 ? context.slice(i).split("\n").slice(0, 6) : [];
    expect(rest.some((l) => l.includes("_Avoid_:") && /citation/i.test(l))).toBe(true);
  });
});

describe("README.md", () => {
  test("mentions npm run ingest", () => {
    expect(readme.includes("npm run ingest")).toBe(true);
  });
  test("mentions the Gemini key variable", () => {
    expect(readme.includes("EXPO_PUBLIC_GEMINI_API_KEY")).toBe(true);
  });
});
