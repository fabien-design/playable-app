import { PICTOGRAMS } from "../../domain/catalog";
import { venueConfidenceSummary, type ObservationInput } from "../../domain/confidence";
import { venueSpeechText } from "../../domain/speech";
import { inTab, type GroupLite } from "../../domain/groups";
import { applyGroupFilters, sportOptions, EMPTY_GROUP_FILTER } from "../../domain/groupFilters";
import { canUse } from "../../domain/premium";

const NOW = new Date("2026-06-10T16:00:00Z");
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86_400_000).toISOString();
const label = (k: string) => PICTOGRAMS.find((p) => p.key === k)!.label;

function speak(observations: ObservationInput[]) {
  const s = venueConfidenceSummary(observations, NOW);
  return venueSpeechText({ name: "Test Court", pictograms: s.pictograms, lastConfirmedDaysAgo: s.lastConfirmedDaysAgo });
}

describe("read aloud chain", () => {
  it("speaks 'not verified' for a pictogram without observations", () => {
    expect(speak([])).toContain(`${label("path")}: not verified.`);
  });

  it("never speaks an old osm or ai yes as plain yes", () => {
    const text = speak([
      { field: "path", value: "yes", source: "osm", observedAt: daysAgo(400) },
      { field: "entrance", value: "yes", source: "ai", observedAt: daysAgo(2) },
      { field: "surface", value: "yes", source: "osm", observedAt: daysAgo(1) },
    ]);
    for (const k of ["path", "entrance", "surface"]) {
      expect(text).not.toContain(`${label(k)}: yes.`);
    }
    expect(text).toMatch(/Accessible route: (not verified|yes, estimated)/);
    expect(text).toMatch(/Gate & entrance: (not verified|yes, estimated)/);
  });

  it("speaks a recently Player-confirmed yes as yes", () => {
    const text = speak([{ field: "surface", value: "yes", source: "player", playerId: "p1", observedAt: daysAgo(3) }]);
    expect(text).toContain(`${label("surface")}: yes.`);
    expect(text).toContain("Last confirmed by a Player 3 days ago.");
    expect(text).not.toContain("No Player has confirmed");
  });

  it("ends with the no-Player sentence without Player confirmation", () => {
    const text = speak([{ field: "path", value: "yes", source: "osm", observedAt: daysAgo(5) }]);
    expect(text.endsWith("No Player has confirmed this Venue recently.")).toBe(true);
  });
});

describe("groups chain", () => {
  const g = (id: string, over: Partial<GroupLite & { sport: any; distanceMi: number }>) => ({
    id,
    organizerId: "o",
    capacity: 10,
    startsAt: new Date(NOW.getTime() + 2 * 86_400_000).toISOString(),
    durationMin: 60,
    cancelled: false,
    adaptive: false,
    sport: "basketball" as const,
    distanceMi: 2,
    ...over,
  });
  const groups = [
    g("a", {}),
    g("b", { sport: "tennis" }),
    g("c", { distanceMi: 8 }),
    g("d", { adaptive: true }),
    g("e", { adaptive: true, distanceMi: 9 }),
    g("f", { startsAt: new Date(NOW.getTime() + 20 * 86_400_000).toISOString() }),
    g("h", { cancelled: true }),
  ];

  it("combines week tab with sport, maxMi and adaptiveOnly", () => {
    const week = groups.filter((x) => inTab(x, "week", NOW));
    expect(week.map((x) => x.id)).toEqual(["a", "b", "c", "d", "e"]);
    const res = applyGroupFilters(week, { sport: "basketball", maxMi: 5, adaptiveOnly: true });
    expect(res.map((x) => x.id)).toEqual(["d"]);
    expect(applyGroupFilters(week, EMPTY_GROUP_FILTER)).toHaveLength(5);
  });

  it("lists only sports present", () => {
    const week = groups.filter((x) => inTab(x, "week", NOW));
    expect(sportOptions(week).sort()).toEqual(["basketball", "tennis"]);
  });

  it("keeps filters free for a free Player", () => {
    expect(canUse("groups", null)).toBe(true);
  });
});
