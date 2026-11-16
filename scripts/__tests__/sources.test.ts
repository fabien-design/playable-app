/** @jest-environment node */
import fs from "fs";
import path from "path";

const file = path.join(__dirname, "..", "sources.json");
const SPORTS = ["basketball","tennis","pickleball","soccer","volleyball","running","swimming","skateboarding","fitness","wheelchair_basketball","boccia"];
const HOSTS = [".gov","mass.gov","boston.gov","cambridgema.gov","somervillema.gov","brooklinema.gov","ymcaboston.org","harvard.edu","mit.edu","bu.edu","northeastern.edu","tufts.edu","tenniscity.org"];
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function haversineMiles(a: number, b: number, c: number, d: number) {
  const r = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2;
  return 2 * 3958.8 * Math.asin(Math.sqrt(h));
}

function load(): any[] {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}
function strings(v: unknown, out: string[] = []): string[] {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
  else if (v && typeof v === "object") Object.values(v).forEach((x) => strings(x, out));
  return out;
}
const pages = () => load().flatMap((e) => e.pages);

describe("scripts/sources.json", () => {
  test("file exists", () => expect(fs.existsSync(file)).toBe(true));
  test("is an array", () => expect(Array.isArray(load())).toBe(true));
  test("has at least 12 entries", () => expect(load().length >= 12).toBe(true));
  test("ids are unique", () => {
    const ids = load().map((e) => e.id);
    expect(new Set(ids).size === ids.length).toBe(true);
  });
  test("ids are kebab-case", () => expect(load().every((e) => typeof e.id === "string" && KEBAB.test(e.id))).toBe(true));
  test("names are non-empty", () => expect(load().every((e) => typeof e.name === "string" && e.name.trim() !== "")).toBe(true));
  test("addresses are non-empty and contain MA", () =>
    expect(load().every((e) => typeof e.address === "string" && e.address.trim() !== "" && e.address.includes("MA"))).toBe(true));
  test("lat and lng are numbers", () =>
    expect(load().every((e) => typeof e.lat === "number" && typeof e.lng === "number")).toBe(true));
  test("coordinates are within 25 miles of downtown Boston", () =>
    expect(load().every((e) => haversineMiles(42.3601, -71.0589, e.lat, e.lng) <= 25)).toBe(true));
  test("sports are non-empty arrays", () =>
    expect(load().every((e) => Array.isArray(e.sports) && e.sports.length > 0)).toBe(true));
  test("sports keys are all allowed", () =>
    expect(load().every((e) => Array.isArray(e.sports) && e.sports.every((s: string) => SPORTS.includes(s)))).toBe(true));
  test("pages are non-empty arrays", () =>
    expect(load().every((e) => Array.isArray(e.pages) && e.pages.length > 0)).toBe(true));
  test("page urls start with https://", () =>
    expect(pages().every((p) => typeof p.url === "string" && p.url.startsWith("https://"))).toBe(true));
  test("page kinds are html, rss or ical", () =>
    expect(pages().every((p) => ["html", "rss", "ical"].includes(p.kind))).toBe(true));
  test("page names are non-empty", () =>
    expect(pages().every((p) => typeof p.name === "string" && p.name.trim() !== "")).toBe(true));
  test("at least 4 distinct sports overall", () =>
    expect(new Set(load().flatMap((e) => e.sports)).size >= 4).toBe(true));
  test("at least 2 rss or ical pages", () =>
    expect(pages().filter((p) => p.kind === "rss" || p.kind === "ical").length >= 2).toBe(true));
  test("every url host is allowed", () =>
    expect(pages().every((p) => {
      const h = new URL(p.url).hostname;
      return HOSTS.some((s) => h.endsWith(s));
    })).toBe(true));
  test("no duplicate urls", () => {
    const u = pages().map((p) => p.url);
    expect(new Set(u).size === u.length).toBe(true);
  });
  test("no email-like strings", () => expect(strings(load()).some((s) => s.includes("@"))).toBe(false));
  test("no phone numbers", () =>
    expect(strings(load()).some((s) => /\(?\d{3}\)?[-. ]\d{3}[-. ]\d{4}/.test(s))).toBe(false));
});
