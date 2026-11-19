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

const adrs = [
  "docs/adr/0016-economy-is-simulated-in-the-demo.md",
  "docs/adr/0017-premium-sells-convenience-never-safety.md",
  "docs/adr/0018-paid-placement-is-labeled-and-never-changes-ranking.md",
  "docs/adr/0019-donations-draw-on-a-sponsor-budget.md",
];

describe("economy ADRs", () => {
  test.each(adrs)("%s exists", (f) => {
    expect(fs.existsSync(path.join(root, f))).toBe(true);
  });
  test.each(adrs)("%s is accepted", (f) => {
    const t = read(f);
    expect(t.includes("Status: accepted")).toBe(true);
  });
  test.each(adrs)("%s is not proposed", (f) => {
    const t = read(f);
    expect(t.length > 0 && !t.includes("Status: proposed")).toBe(true);
  });
  test("0016 mentions $34.99", () => {
    expect(read(adrs[0]).includes("$34.99")).toBe(true);
  });
  test("0018 mentions composeResults", () => {
    expect(read(adrs[2]).includes("composeResults")).toBe(true);
  });
  test("0019 mentions paused message", () => {
    expect(read(adrs[3]).includes("Donations are paused until a Sponsor adds funds.")).toBe(true);
  });
});

describe("CONTEXT.md terms", () => {
  const context = read("CONTEXT.md");
  test.each(["Premium", "Featured Venue", "Sponsored card", "Affiliate link", "Sponsor budget"])(
    "%s has a bold term followed by _Avoid_",
    (term) => {
      const i = context.indexOf(`**${term}**`);
      expect(i).toBeGreaterThanOrEqual(0);
      const rest = context.slice(i);
      const end = rest.search(/\n\s*\n/);
      const para = end === -1 ? rest : rest.slice(0, end);
      expect(para.includes("_Avoid_:")).toBe(true);
    },
  );
});

describe("PRODUCT.md", () => {
  const product = read("docs/PRODUCT.md");
  test("premium subscription not out of scope", () => {
    expect(product.length > 0 && !has(product, "premium subscription")).toBe(true);
  });
  test.each(["Premium", "Featured", "Sponsored", "Affiliate link", "Booking help", "Repeat weekly"])(
    "mentions %s",
    (s) => {
      expect(product.includes(s)).toBe(true);
    },
  );
});

describe("DATA.md", () => {
  const data = read("docs/DATA.md");
  test.each(["sponsors", "featured_listings", "sponsored_cards", "affiliate_offers", "premiumSince", "sponsorId"])(
    "mentions %s",
    (s) => {
      expect(data.includes(s)).toBe(true);
    },
  );
});

describe("slice 10", () => {
  test("slice file exists", () => {
    expect(fs.existsSync(path.join(root, "docs/slices/10-economy.md"))).toBe(true);
  });
  test("has at least 5 checkboxes", () => {
    const t = read("docs/slices/10-economy.md");
    expect((t.match(/- \[ \]/g) ?? []).length).toBeGreaterThanOrEqual(5);
  });
  const rows = read("docs/slices/README.md").split("\n");
  test("row 10 mentions Economy", () => {
    expect(rows.some((l) => /^\|\s*10\b/.test(l) && has(l, "Economy"))).toBe(true);
  });
  test("row 11 mentions Corrections", () => {
    expect(rows.some((l) => /^\|\s*11\b/.test(l) && has(l, "Corrections"))).toBe(true);
  });
});

describe("CLAUDE.md", () => {
  const claude = read("CLAUDE.md");
  test("mentions ADR-0016", () => {
    expect(claude.includes("ADR-0016")).toBe(true);
  });
  test("mentions ADR-0018", () => {
    expect(claude.includes("ADR-0018")).toBe(true);
  });
});
