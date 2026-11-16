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
const hasAny = (t: string, options: string[]): boolean => options.some((o) => has(t, o));

const adrPath = "docs/adr/0010-ai-first-sources.md";
const adr = read(adrPath);
const readme = read("README.md");
const data = read("docs/DATA.md");

describe("ADR-0010 AI-first sources", () => {
  test("file exists", () => expect(fs.existsSync(path.join(root, adrPath))).toBe(true));

  test.each([["Gemini"], ["list page"], ["cross-check"], ["Conflicting"], ["personal data"], ["--ai-limit"], ["30"], ["2 days"], ["ADR-0008"], ["ADR-0009"]])(
    "mentions %s",
    (s) => expect(has(adr, s)).toBe(true),
  );

  test("every source or any source", () => expect(hasAny(adr, ["every source", "any source"])).toBe(true));

  test("verbatim or exact quote", () => expect(hasAny(adr, ["verbatim", "exact quote"])).toBe(true));

  test("never infer or never inferred", () => expect(hasAny(adr, ["never infer", "never inferred"])).toBe(true));

  test("4.5 s or 4.5 seconds", () => expect(hasAny(adr, ["4.5 s", "4.5 seconds"])).toBe(true));

  test("amends ADR-0008 and ADR-0009", () => {
    expect(has(adr, "amend")).toBe(true);
    expect(has(adr, "ADR-0008")).toBe(true);
    expect(has(adr, "ADR-0009")).toBe(true);
  });

  test("one AI page limit is lifted", () => expect(hasAny(adr, ["one AI page", "single AI page"])).toBe(true));
});

describe("README.md", () => {
  test.each([["--page"], ["--ai-limit"]])("mentions %s", (s) => expect(has(readme, s)).toBe(true));
});

describe("DATA.md", () => {
  test("mentions method ai", () => {
    expect(/\bmethod\b[\s\S]{0,200}?\bai\b|\bai\b[\s\S]{0,200}?\bmethod\b/i.test(data)).toBe(true);
  });

  test("mentions method parser", () => {
    expect(/\bmethod\b[\s\S]{0,200}?\bparser\b|\bparser\b[\s\S]{0,200}?\bmethod\b/i.test(data)).toBe(true);
  });
});
