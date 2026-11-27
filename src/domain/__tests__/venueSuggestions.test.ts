import { checkPinMove, checkSuggestedLink, googleListingUrl, latestLocation } from "../venueSuggestions";

describe("googleListingUrl", () => {
  it("searches the name and city on Google Maps, no API key", () => {
    const u = googleListingUrl({ name: "Peters Park", city: "Boston", lat: 42.3, lng: -71.06 });
    expect(u).toBe("https://www.google.com/maps/search/?api=1&query=Peters+Park%2C+Boston");
    expect(u).not.toMatch(/key=/);
  });
  it("drops the (demo) suffix", () => {
    expect(googleListingUrl({ name: "Elm Court (demo)", city: "Cambridge", lat: 0, lng: 0 })).toContain("query=Elm+Court%2C+Cambridge");
  });
});

describe("checkSuggestedLink", () => {
  it("adds https and labels with the host", () => {
    expect(checkSuggestedLink("www.cityclub.org/tennis")).toEqual({ ok: true, url: "https://www.cityclub.org/tennis", label: "cityclub.org" });
  });
  it("keeps a typed label", () => {
    expect(checkSuggestedLink("https://x.org", " Club page ")).toEqual({ ok: true, url: "https://x.org", label: "Club page" });
  });
  it("refuses non web links", () => {
    expect(checkSuggestedLink("mailto:a@b.c").ok).toBe(false);
    expect(checkSuggestedLink("  ").ok).toBe(false);
  });
});

describe("checkPinMove", () => {
  it("allows a small move", () => {
    expect(checkPinMove({ lat: 42.35, lng: -71.06 }, { lat: 42.351, lng: -71.061 }).ok).toBe(true);
  });
  it("refuses more than 1 mi", () => {
    expect(checkPinMove({ lat: 42.35, lng: -71.06 }, { lat: 42.4, lng: -71.06 }).ok).toBe(false);
  });
});

describe("latestLocation", () => {
  it("returns the newest location row, ignoring links", () => {
    const rows = [
      { kind: "location" as const, lat: 1, lng: 1, createdAt: "2026-11-01" },
      { kind: "location" as const, lat: 2, lng: 2, createdAt: "2026-11-03" },
      { kind: "link" as const, lat: null, lng: null, createdAt: "2026-11-05" },
    ];
    expect(latestLocation(rows)).toEqual({ lat: 2, lng: 2 });
    expect(latestLocation([])).toBeNull();
  });
});
