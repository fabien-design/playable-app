import type { SportKey } from "../catalog";
import {
  DISTANCE_OPTIONS,
  EMPTY_GROUP_FILTER,
  applyGroupFilters,
  distanceLabel,
  isFilterActive,
  sportOptions,
  type FilterableGroup,
  type GroupFilter,
} from "../groupFilters";

type G = FilterableGroup & { id: string };

const g = (id: string, sport: SportKey, distanceMi: number, adaptive = false): G => ({
  id,
  sport,
  distanceMi,
  adaptive,
});

const groups: G[] = [
  g("a", "basketball", 2),
  g("b", "tennis", 5),
  g("c", "wheelchair_basketball", 3, true),
  g("d", "basketball", 10),
  g("e", "boccia", 0.5, true),
  g("f", "tennis", 7.5),
];

const ids = (list: readonly G[]) => list.map((x) => x.id);
const f = (p: Partial<GroupFilter>): GroupFilter => ({ ...EMPTY_GROUP_FILTER, ...p });

describe("EMPTY_GROUP_FILTER", () => {
  it("has no sport, no distance cap, adaptiveOnly off", () => {
    expect(EMPTY_GROUP_FILTER).toEqual({ sport: null, maxMi: null, adaptiveOnly: false });
  });
});

describe("DISTANCE_OPTIONS", () => {
  it("is exactly [null, 1, 3, 5, 10]", () => {
    expect([...DISTANCE_OPTIONS]).toEqual([null, 1, 3, 5, 10]);
  });
});

describe("applyGroupFilters", () => {
  it("empty filter returns all groups", () => {
    expect(ids(applyGroupFilters(groups, EMPTY_GROUP_FILTER))).toEqual(["a", "b", "c", "d", "e", "f"]);
  });

  it("empty input returns an empty array", () => {
    expect(applyGroupFilters([], f({ sport: "tennis" }))).toEqual([]);
  });

  it("sport alone keeps only that sport", () => {
    expect(ids(applyGroupFilters(groups, f({ sport: "tennis" })))).toEqual(["b", "f"]);
  });

  it("sport with no match returns empty", () => {
    expect(applyGroupFilters(groups, f({ sport: "swimming" }))).toEqual([]);
  });

  it("maxMi alone keeps groups within distance", () => {
    expect(ids(applyGroupFilters(groups, f({ maxMi: 3 })))).toEqual(["a", "c", "e"]);
  });

  it("maxMi boundary is inclusive", () => {
    expect(ids(applyGroupFilters(groups, f({ maxMi: 5 })))).toContain("b");
    expect(ids(applyGroupFilters(groups, f({ maxMi: 10 })))).toContain("d");
  });

  it("maxMi excludes groups just beyond the cap", () => {
    expect(ids(applyGroupFilters(groups, f({ maxMi: 5 })))).not.toContain("f");
  });

  it("adaptiveOnly keeps only adaptive groups", () => {
    expect(ids(applyGroupFilters(groups, f({ adaptiveOnly: true })))).toEqual(["c", "e"]);
  });

  it("adaptiveOnly false does not drop adaptive groups", () => {
    expect(ids(applyGroupFilters(groups, f({ adaptiveOnly: false })))).toContain("c");
  });

  it("combines sport and maxMi", () => {
    expect(ids(applyGroupFilters(groups, f({ sport: "basketball", maxMi: 5 })))).toEqual(["a"]);
  });

  it("combines maxMi and adaptiveOnly", () => {
    expect(ids(applyGroupFilters(groups, f({ maxMi: 1, adaptiveOnly: true })))).toEqual(["e"]);
  });

  it("combines sport and adaptiveOnly", () => {
    expect(ids(applyGroupFilters(groups, f({ sport: "basketball", adaptiveOnly: true })))).toEqual([]);
  });

  it("combines all three filters", () => {
    expect(
      ids(applyGroupFilters(groups, f({ sport: "wheelchair_basketball", maxMi: 3, adaptiveOnly: true }))),
    ).toEqual(["c"]);
  });

  it("preserves input order", () => {
    const reversed = [...groups].reverse();
    expect(ids(applyGroupFilters(reversed, f({ maxMi: 5 })))).toEqual(["e", "c", "b", "a"]);
  });

  it("returns the same object references", () => {
    const out = applyGroupFilters(groups, f({ sport: "tennis" }));
    expect(out[0]).toBe(groups[1]);
    expect(out[1]).toBe(groups[5]);
  });

  it("does not mutate the input array", () => {
    const copy = [...groups];
    applyGroupFilters(groups, f({ sport: "tennis", maxMi: 1 }));
    expect(groups).toEqual(copy);
    expect(groups.length).toBe(6);
  });

  it("does not mutate the filter", () => {
    const filter = f({ sport: "tennis", maxMi: 5, adaptiveOnly: true });
    const snapshot = { ...filter };
    applyGroupFilters(groups, filter);
    expect(filter).toEqual(snapshot);
  });

  it("returns a new array even for the empty filter", () => {
    expect(applyGroupFilters(groups, EMPTY_GROUP_FILTER)).not.toBe(groups);
  });
});

describe("isFilterActive", () => {
  it("is false for the empty filter", () => {
    expect(isFilterActive(EMPTY_GROUP_FILTER)).toBe(false);
  });

  it("is true when only sport is set", () => {
    expect(isFilterActive(f({ sport: "soccer" }))).toBe(true);
  });

  it("is true when only maxMi is set", () => {
    expect(isFilterActive(f({ maxMi: 1 }))).toBe(true);
  });

  it("is true when only adaptiveOnly is set", () => {
    expect(isFilterActive(f({ adaptiveOnly: true }))).toBe(true);
  });

  it("is true when all fields are set", () => {
    expect(isFilterActive({ sport: "tennis", maxMi: 10, adaptiveOnly: true })).toBe(true);
  });
});

describe("sportOptions", () => {
  it("returns unique sports in first-appearance order", () => {
    expect(sportOptions(groups)).toEqual(["basketball", "tennis", "wheelchair_basketball", "boccia"]);
  });

  it("returns an empty array for no groups", () => {
    expect(sportOptions([])).toEqual([]);
  });

  it("dedupes repeated sports", () => {
    expect(sportOptions([{ sport: "tennis" }, { sport: "tennis" }, { sport: "tennis" }])).toEqual(["tennis"]);
  });

  it("does not sort alphabetically", () => {
    expect(sportOptions([{ sport: "tennis" }, { sport: "basketball" }])).toEqual(["tennis", "basketball"]);
  });
});

describe("distanceLabel", () => {
  it("labels null as Any distance", () => {
    expect(distanceLabel(null)).toBe("Any distance");
  });

  it("labels 1 as 1 mi", () => {
    expect(distanceLabel(1)).toBe("1 mi");
  });

  it("labels 3 as 3 mi", () => {
    expect(distanceLabel(3)).toBe("3 mi");
  });

  it("labels 10 as 10 mi", () => {
    expect(distanceLabel(10)).toBe("10 mi");
  });
});

describe("search and level (feedback round 1)", () => {
  type R = FilterableGroup & { id: string };
  const rows: R[] = [
    { id: "p", sport: "basketball", distanceMi: 1, adaptive: false, title: "Pickup run", venue: { name: "Peters Park Court" }, level: "all", beginnerFriendly: false },
    { id: "q", sport: "tennis", distanceMi: 1, adaptive: false, title: "Morning doubles", venue: { name: "Riverside Park" }, level: "level2", beginnerFriendly: false },
    { id: "r", sport: "tennis", distanceMi: 1, adaptive: false, title: "First rallies", venue: { name: "Café Field" }, level: "level1", beginnerFriendly: true },
    { id: "s", sport: "soccer", distanceMi: 1, adaptive: false, title: "Kickabout", venue: { name: "Riverside Park" }, level: "beginner", beginnerFriendly: false },
  ];
  const run = (p: Partial<GroupFilter>) => applyGroupFilters(rows, f(p)).map((x) => x.id);

  it("matches the Venue name, case and accents ignored", () => {
    expect(run({ query: "riverside" })).toEqual(["q", "s"]);
    expect(run({ query: "CAFE" })).toEqual(["r"]);
  });
  it("matches the title and the sport label, every word needed", () => {
    expect(run({ query: "doubles" })).toEqual(["q"]);
    expect(run({ query: "tennis riverside" })).toEqual(["q"]);
  });
  it("blank query keeps everything", () => {
    expect(run({ query: "   " })).toEqual(["p", "q", "r", "s"]);
  });
  it("Beginner friendly keeps beginnerFriendly, Beginner level and Open to all", () => {
    expect(run({ level: "beginner" })).toEqual(["p", "r", "s"]);
  });
  it("Level 2 keeps Level 2 and Open to all", () => {
    expect(run({ level: "level2" })).toEqual(["p", "q"]);
  });
  it("query and level make the filter active", () => {
    expect(isFilterActive(f({ query: "x" }))).toBe(true);
    expect(isFilterActive(f({ level: "level1" }))).toBe(true);
    expect(isFilterActive(f({ query: "  " }))).toBe(false);
  });
});
