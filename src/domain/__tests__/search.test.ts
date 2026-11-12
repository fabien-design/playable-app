import { BOSTON_CENTER } from "../distance";
import { filtersToChips, findPlace, nearestPlaceName, placeInText, resolveOrigin, searchDate, type SearchFilters } from "../search";

const F = (f: Partial<SearchFilters>): SearchFilters => ({ sports: [], accessibility: [], ...f });
const NOW = new Date("2026-11-10T14:00:00Z"); // Tuesday

describe("gazetteer", () => {
  it("has about 30 places and finds names and aliases", () => {
    expect(findPlace("cambridge")?.name).toBe("Cambridge");
    expect(findPlace("Southie")?.name).toBe("South Boston");
    expect(findPlace("Atlantis")).toBeNull();
    expect(placeInText("courts near harvard square please")).toBe("Harvard Square");
  });
});

describe("resolveOrigin", () => {
  const home = { lat: 42.35, lng: -71.1 };
  const mapCenter = { lat: 42.4, lng: -71.0 };
  const base = { device: BOSTON_CENTER, mapCenter, home, work: null };

  it("uses the Player's places, or the map center with a note when missing", () => {
    expect(resolveOrigin({ ...base, filters: F({ near: "home" }) })).toEqual({ origin: home });
    expect(resolveOrigin({ ...base, filters: F({ near: "work" }) })).toEqual({
      origin: mapCenter,
      note: "No work place set: using the map center",
    });
  });

  it("uses the gazetteer for a place, the device otherwise", () => {
    expect(resolveOrigin({ ...base, filters: F({ nearPlace: "Cambridge" }) }).origin).toEqual(findPlace("Cambridge")?.at);
    expect(resolveOrigin({ ...base, filters: F({}) })).toEqual({ origin: BOSTON_CENTER });
  });
});

describe("searchDate", () => {
  it("resolves days in New York, a weekday meaning the next one (today included)", () => {
    expect(searchDate(NOW, undefined)).toEqual({ year: 2026, month: 11, day: 10 });
    expect(searchDate(NOW, "tomorrow")).toEqual({ year: 2026, month: 11, day: 11 });
    expect(searchDate(NOW, "sat")).toEqual({ year: 2026, month: 11, day: 14 });
    expect(searchDate(NOW, "tue")).toEqual({ year: 2026, month: 11, day: 10 });
  });
});

describe("filtersToChips", () => {
  it("labels the demo sentence's requirements and removes one at a time", () => {
    const f = F({ sports: ["basketball", "tennis"], lit: true, openAfter: "20:00", accessibility: ["path", "entrance", "surface"], near: "work" });
    const chips = filtersToChips(f);
    expect(chips.map((c) => c.label)).toEqual([
      "Basketball",
      "Tennis",
      "Lit",
      "After 8 PM",
      "Accessible route",
      "Gate & entrance",
      "Court surface",
      "Near work",
    ]);
    const noTennis = chips[1].remove(f);
    expect(noTennis.sports).toEqual(["basketball"]);
    expect(chips[3].remove(f).openAfter).toBeUndefined();
    expect(f.openAfter).toBe("20:00"); // not mutated
  });
});

describe("nearestPlaceName", () => {
  it("names a position by the closest neighborhood", () => {
    expect(nearestPlaceName({ lat: 42.3505, lng: -71.1054 })).toBe("Kenmore"); // Alex's home
    expect(nearestPlaceName({ lat: 42.3626, lng: -71.0843 })).toBe("Kendall Square"); // Maya's work
  });
});
