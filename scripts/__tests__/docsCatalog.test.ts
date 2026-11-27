/** @jest-environment node */
import * as fs from "fs";
import * as path from "path";

const root = path.resolve(__dirname, "../..");
const read = (f: string): string => {
  try {
    return fs.readFileSync(path.join(root, f), "utf8");
  } catch {
    return "";
  }
};
const has = (t: string, s: string): boolean => t.toLowerCase().includes(s.toLowerCase());

const adrPath = "docs/adr/0009-supabase-venue-catalog.md";
const adr = read(adrPath);
const claude = read("CLAUDE.md");
const env = read(".env.example");
const readme = read("README.md");
const data = read("docs/DATA.md");
const context = read("CONTEXT.md");

describe("ADR-0009", () => {
  test("file exists", () => expect(fs.existsSync(path.join(root, adrPath))).toBe(true));
  test.each([
    ["ADR-0003"],
    ["Supabase"],
    ["publishable key"],
    ["secret key"],
    ["read-only"],
    ["offline"],
    ["urbnparks"],
    ["robots.txt"],
    ["2 days"],
    ["Nominatim"],
    ["Restrooms: Yes"],
    ["not seen"],
  ])("mentions %s", (s) => expect(has(adr, s)).toBe(true));
  test("RLS", () => expect(/row level security|\bRLS\b/i.test(adr)).toBe(true));
  test("rate limit", () =>
    expect(/1 request per second|1 req\/s/i.test(adr)).toBe(true));
  test("profile and Players stay on phone", () => {
    expect(/accessibility profile/i.test(adr)).toBe(true);
    expect(/players?/i.test(adr) && /on the phone|on-device|on the device/i.test(adr)).toBe(true);
  });
  test("missing venues not deleted", () => expect(/not deleted|never deleted|not removed/i.test(adr)).toBe(true));
});

describe("CLAUDE.md", () => {
  const stack = claude.split(/^## /m).find((s) => /^Stack/i.test(s)) ?? "";
  test("Supabase in Stack", () => expect(has(stack, "Supabase")).toBe(true));
  test("secret key rule", () => {
    expect(has(claude, "SUPABASE_SECRET_KEY")).toBe(true);
    expect(has(claude, "EXPO_PUBLIC_")).toBe(true);
    expect(/SUPABASE_SECRET_KEY[^\n]*never|never[^\n]*SUPABASE_SECRET_KEY/i.test(claude)).toBe(true);
  });
  test.each([
    ["Expo Go compatible only"],
    ["Never use a Google Maps Map ID"],
    ["Unverified"],
    ["No secrets in git"],
    ["Never send personal data to the AI"],
    ["US conventions"],
    ["Accessibility of the app itself"],
    ["Demo data"],
    ["Screens never import from"],
  ])("keeps rule %s", (s) => expect(has(claude, s)).toBe(true));
});

describe(".env.example", () => {
  const lines = env.split(/\r?\n/);
  test.each([
    ["EXPO_PUBLIC_SUPABASE_URL="],
    ["EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY="],
    ["SUPABASE_SECRET_KEY="],
    ["EXPO_PUBLIC_GEMINI_API_KEY="],
  ])("has %s", (s) => expect(env.includes(s)).toBe(true));
  test("no secret/publishable values", () => {
    expect(env.includes("SUPABASE_SECRET_KEY=")).toBe(true);
    const bad = lines.filter((l) => /^(SUPABASE_SECRET_KEY|EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY)=\s*\S/.test(l));
    expect(bad).toEqual([]);
  });
  test("no EXPO_PUBLIC_SUPABASE_SECRET", () =>
    expect(lines.some((l) => l.startsWith("EXPO_PUBLIC_SUPABASE_SECRET"))).toBe(false));
});

describe("README.md", () => {
  test.each([["npm run ingest"], ["--max-age-days"], ["--limit"], ["npm run catalog:check"], ["Supabase"]])(
    "mentions %s",
    (s) => expect(has(readme, s)).toBe(true),
  );
});

describe("DATA.md", () => {
  test("tables", () => {
    expect(has(data, "catalog_venues")).toBe(true);
    expect(has(data, "catalog_facts")).toBe(true);
  });
  test("2-day refresh", () => expect(/2[- ]days?/i.test(data)).toBe(true));
});

describe("CONTEXT.md", () => {
  test("Catalog entry with Avoid", () => {
    const i = context.indexOf("**Catalog**");
    expect(i).toBeGreaterThanOrEqual(0);
    expect(context.slice(i, i + 800)).toContain("_Avoid_:");
  });
});
