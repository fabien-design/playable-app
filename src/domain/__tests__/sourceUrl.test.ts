import { dedupeSources, findSharedSource, normalizeSourceUrl, type SharedSource } from "../sourceUrl";

describe("normalizeSourceUrl", () => {
  it("returns null for empty, non-http or unparseable input", () => {
    expect(normalizeSourceUrl("")).toBeNull();
    expect(normalizeSourceUrl("   ")).toBeNull();
    expect(normalizeSourceUrl("about:text")).toBeNull();
    expect(normalizeSourceUrl("ftp://x")).toBeNull();
    expect(normalizeSourceUrl("http://")).toBeNull();
  });
  it("lowercases host, drops www, protocol, trailing slash and fragment", () => {
    expect(normalizeSourceUrl("https://www.Boston.gov/parks/")).toBe("boston.gov/parks");
    expect(normalizeSourceUrl("http://boston.gov/parks#x")).toBe("boston.gov/parks");
  });
  it("treats a missing protocol as https", () => {
    expect(normalizeSourceUrl("boston.gov/parks")).toBe("boston.gov/parks");
  });
  it("keeps the query", () => {
    expect(normalizeSourceUrl("https://boston.gov/parks?id=2")).toBe("boston.gov/parks?id=2");
  });
});

const A: SharedSource = { url: "https://www.boston.gov/parks/", name: "Boston Parks" };
const B: SharedSource = { url: "https://example.org/a", name: "alpha" };

describe("findSharedSource", () => {
  it("finds a match across spellings", () => {
    expect(findSharedSource("http://boston.gov/parks#x", [B, A])).toBe(A);
  });
  it("returns null when nothing matches or input is invalid", () => {
    expect(findSharedSource("https://other.com", [A, B])).toBeNull();
    expect(findSharedSource("", [A, B])).toBeNull();
    expect(findSharedSource("ftp://x", [A, B])).toBeNull();
  });
  it("returns the first match", () => {
    const dup = { url: "boston.gov/parks", name: "Dup" };
    expect(findSharedSource("boston.gov/parks", [A, dup])).toBe(A);
  });
});

describe("dedupeSources", () => {
  it("drops invalid, keeps first of each url, sorts by name case-insensitively", () => {
    const out = dedupeSources([
      A,
      { url: "ftp://x", name: "Bad" },
      { url: "http://boston.gov/parks", name: "Later" },
      B,
    ]);
    expect(out).toEqual([B, A]);
  });
});
