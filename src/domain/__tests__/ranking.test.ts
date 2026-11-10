import { PICTOGRAM_KEYS, type FieldKey, type PictogramKey } from "../catalog";
import { venueConfidenceSummary, type ObservationInput } from "../confidence";
import { BOSTON_CENTER } from "../distance";
import { parseHours } from "../hours";
import { rankVenues, type RankableVenue } from "../ranking";
import type { SearchFilters } from "../search";

const NOW = new Date("2026-11-10T14:00:00Z"); // Tue 9 AM in New York
const ago = (d: number) => new Date(NOW.getTime() - d * 86_400_000).toISOString();

type Spec = Partial<Record<FieldKey, "yes" | "yesEst" | "partial" | "no" | "unverified">>;

/** A Venue whose fields have the given states (verified Yes by default). */
function venue(id: string, opts: { spec?: Spec; lat?: number; hours?: string | null; sports?: RankableVenue["sports"]; access?: RankableVenue["accessType"]; indoor?: boolean; groups?: RankableVenue["groups"] } = {}): RankableVenue {
  const obs: ObservationInput[] = [];
  for (const field of [...PICTOGRAM_KEYS, "hours" as const]) {
    const st = opts.spec?.[field] ?? "yes";
    const add = (value: "yes" | "partial" | "no", source: ObservationInput["source"], d: number, p = "p1") =>
      obs.push({ field, value, source, playerId: source === "player" ? p : null, observedAt: ago(d) });
    if (st === "yes") [3, 10, 20].forEach((d, i) => add("yes", "player", d, `p${i}`));
    if (st === "yesEst") [5, 15].forEach((d) => add("yes", "osm", d));
    if (st === "partial") [3, 10].forEach((d) => add("partial", "player", d));
    if (st === "no") [3, 10].forEach((d) => add("no", "player", d));
  }
  return {
    id,
    name: id,
    sports: opts.sports ?? ["basketball"],
    lat: opts.lat ?? BOSTON_CENTER.lat,
    lng: BOSTON_CENTER.lng,
    accessType: opts.access ?? "public",
    indoor: opts.indoor ?? false,
    schedule: parseHours(opts.hours === undefined ? "Mo-Su 06:00-22:00" : opts.hours),
    summary: venueConfidenceSummary(obs, NOW),
    groups: opts.groups ?? [],
  };
}

const ctx = (needs: PictogramKey[] = []) => ({ origin: BOSTON_CENTER, needs, now: NOW });
const F = (f: Partial<SearchFilters>): SearchFilters => ({ sports: [], accessibility: [], ...f });
const ids = (r: { venueId: string }[]) => r.map((x) => x.venueId);

describe("rankVenues", () => {
  it("always excludes Venues whose required pictograms are No or Unverified", () => {
    const vs = [venue("ok"), venue("est", { spec: { surface: "yesEst" } }), venue("partial", { spec: { path: "partial" } }), venue("no", { spec: { entrance: "no" } }), venue("unv", { spec: { surface: "unverified" } })];
    const r = rankVenues(vs, F({ accessibility: ["path", "entrance", "surface"] }), ctx());
    expect(ids(r).sort()).toEqual(["est", "ok", "partial"]);
    for (const res of r) for (const req of res.required) expect(req.state).not.toBe("unverified");
    expect(r.find((x) => x.venueId === "partial")?.warnings).toContain("Accessible route: Partial");
    expect(r.find((x) => x.venueId === "est")?.warnings).toContain("Court surface: estimated, not confirmed by players");
    expect(r[0].venueId).toBe("ok");
  });

  it("re-ranks by the Accessibility profile without excluding", () => {
    const vs = [venue("restroomNo", { spec: { toilets: "no" }, lat: BOSTON_CENTER.lat + 0.001 }), venue("restroomYes", { lat: BOSTON_CENTER.lat + 0.01 })];
    const alex = rankVenues(vs, F({ sports: ["basketball"] }), ctx());
    const maya = rankVenues(vs, F({ sports: ["basketball"] }), ctx(["toilets"]));
    expect(ids(alex)).toEqual(["restroomNo", "restroomYes"]); // closer first
    expect(ids(maya)).toEqual(["restroomYes", "restroomNo"]); // profile wins, nobody excluded
    expect(maya[1].warnings).toContain("Accessible restroom: No");
  });

  it("warns about Unverified profile needs", () => {
    const r = rankVenues([venue("v", { spec: { toilets: "unverified" } })], F({}), ctx(["toilets"]));
    expect(r[0].warnings).toContain("Accessible restroom not verified");
  });

  it("excludes a Venue closed at openAfter, keeps unknown hours with a warning", () => {
    const vs = [venue("late", { hours: "Mo-Su 06:00-22:00" }), venue("early", { hours: "Mo-Su 06:00-19:00" }), venue("unknown", { hours: null })];
    const r = rankVenues(vs, F({ openAfter: "20:00" }), ctx());
    expect(ids(r).sort()).toEqual(["late", "unknown"]);
    expect(r.find((x) => x.venueId === "late")?.reasons).toContain("Open till 10 PM");
    expect(r.find((x) => x.venueId === "unknown")?.warnings).toContain("Hours unknown");
  });

  it("handles lighting: No excludes, Unverified warns, Yes gives a reason", () => {
    const vs = [venue("lit"), venue("dark", { spec: { lighting: "no" } }), venue("unv", { spec: { lighting: "unverified" } })];
    const r = rankVenues(vs, F({ lit: true }), ctx());
    expect(ids(r)).toEqual(["lit", "unv"]);
    expect(r[0].reasons[0]).toBe("Lighting confirmed by players 3 days ago");
    expect(r[1].warnings).toContain("Lighting not verified");
  });

  it("applies sport, distance, free and indoor hard filters", () => {
    const vs = [
      venue("bb"),
      venue("tennis", { sports: ["tennis"] }),
      venue("far", { lat: BOSTON_CENTER.lat + 0.2 }), // ≈ 14 mi
      venue("paid", { access: "booking" }),
      venue("indoor", { indoor: true }),
    ];
    expect(ids(rankVenues(vs, F({ sports: ["basketball"] }), ctx())).sort()).toEqual(["bb", "indoor", "paid"]);
    expect(ids(rankVenues(vs, F({ freeOnly: true, indoor: false }), ctx())).sort()).toEqual(["bb", "tennis"]);
    expect(ids(rankVenues(vs, F({ maxDistanceMi: 20 }), ctx()))).toContain("far");
  });

  it("boosts Venues with upcoming Groups, more when the Player wants a Group", () => {
    const soon = new Date(NOW.getTime() + 8 * 3_600_000).toISOString();
    const vs = [venue("noGroup"), venue("group", { lat: BOSTON_CENTER.lat + 0.005, groups: [{ startsAt: soon, beginnerFriendly: true, adaptive: false }] })];
    const plain = rankVenues(vs, F({}), ctx());
    const wants = rankVenues(vs, F({ wantsGroup: true }), ctx());
    const gap = (r: typeof plain) => r.find((x) => x.venueId === "group")!.score - r.find((x) => x.venueId === "noGroup")!.score;
    expect(gap(wants)).toBeGreaterThan(gap(plain));
    expect(wants[0].venueId).toBe("group");
    expect(wants[0].reasons).toContain("1 upcoming Group");
  });

  it("scores 0–100 and numbers results by rank", () => {
    const r = rankVenues([venue("a"), venue("b", { lat: BOSTON_CENTER.lat + 0.02 })], F({ lit: true }), ctx());
    expect(r.map((x) => x.rank)).toEqual([1, 2]);
    for (const x of r) {
      expect(x.score).toBeGreaterThanOrEqual(0);
      expect(x.score).toBeLessThanOrEqual(100);
      expect(x.reasons.length).toBeGreaterThan(0);
    }
  });
});

describe("hours in doubt after a Correction", () => {
  it('warns "Hours may be wrong" in search results', () => {
    const corrected = venue("v");
    const withNo = { ...corrected, summary: { ...corrected.summary, hours: { ...corrected.summary.hours, state: "no" as const } } };
    expect(rankVenues([withNo], F({}), ctx())[0].warnings).toContain("Hours may be wrong");
    expect(rankVenues([venue("ok")], F({}), ctx())[0].warnings).not.toContain("Hours may be wrong");
  });
});
