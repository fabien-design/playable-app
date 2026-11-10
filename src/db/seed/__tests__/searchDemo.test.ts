// Acceptance checks of slice 2 on the real seed: the demo sentence finds results, explains them,
// never lists a required pictogram as Unverified, and Alex and Maya get different rankings.
import { venueConfidenceSummary } from "@/domain/confidence";
import { parseHours } from "@/domain/hours";
import { parseQuery } from "@/domain/queryParser";
import { rankVenues, type RankableVenue } from "@/domain/ranking";
import { resolveOrigin, type SearchFilters } from "@/domain/search";

import { buildSeed } from "../data";

const NOW = new Date("2026-11-10T14:00:00Z");
const seed = buildSeed(NOW);
const venues: RankableVenue[] = seed.venues.map((v) => ({
  id: v.id,
  name: v.name,
  sports: v.sports,
  lat: v.lat,
  lng: v.lng,
  accessType: v.accessType,
  indoor: v.indoor ?? false,
  schedule: parseHours(v.openingHours),
  summary: venueConfidenceSummary(
    seed.observations.filter((o) => o.venueId === v.id).map((o) => ({ ...o, playerId: o.playerId ?? null })),
    NOW,
  ),
  groups: seed.groups
    .filter((g) => g.venueId === v.id)
    .map((g) => ({ startsAt: g.startsAt, beginnerFriendly: g.beginnerFriendly ?? false, adaptive: g.adaptive ?? false })),
}));

const alex = seed.players.find((p) => p.name === "Alex")!;
const maya = seed.players.find((p) => p.name === "Maya")!;

function rankFor(player: typeof alex, filters: SearchFilters) {
  const { origin } = resolveOrigin({
    filters,
    device: { lat: 42.3601, lng: -71.0589 },
    mapCenter: { lat: 42.3601, lng: -71.0589 },
    home: { lat: player.homeLat!, lng: player.homeLng! },
    work: { lat: player.workLat!, lng: player.workLng! },
  });
  return rankVenues(venues, filters, { origin, needs: player.needs ?? [], now: NOW });
}

describe("slice 2 on the seed", () => {
  const demo = parseQuery("lit court open after 8 pm, wheelchair accessible, near work");

  it("finds explained results for the demo sentence, never with an Unverified requirement", () => {
    const r = rankFor(alex, demo);
    expect(r.length).toBeGreaterThan(0);
    for (const x of r) {
      expect(x.reasons.length).toBeGreaterThan(0);
      for (const req of x.required) expect(["yes", "partial"]).toContain(req.state);
    }
  });

  it("ranks differently for Maya than for Alex, from the same place (only the profile differs)", () => {
    const sentence = { ...parseQuery("basketball court"), maxDistanceMi: 10 };
    expect(sentence.near).toBeUndefined();
    const a = rankFor(alex, sentence).map((x) => x.venueId);
    const m = rankFor(maya, sentence).map((x) => x.venueId);
    expect(a.length).toBeGreaterThan(1);
    expect(m.length).toBeGreaterThan(1);
    expect(m).not.toEqual(a);
  });
});
