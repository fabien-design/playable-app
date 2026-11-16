import { PICTOGRAM_KEYS, type FieldKey } from "@/domain/catalog";
import { computeStatus, venueConfidenceSummary } from "@/domain/confidence";
import { parseHours } from "@/domain/hours";
import { nyParts } from "@/domain/time";
import { statusSourceText } from "@/domain/venueText";

import real from "../ai/venues.json";
import { buildSeed } from "../data";

const NOW = new Date("2026-11-16T14:00:00Z"); // Monday 9:00 AM in New York
const seed = buildSeed(NOW);
const realIds = real.venues.map((v) => v.id);
const obsFor = (venueId: string, field: FieldKey) =>
  seed.observations.filter((o) => o.venueId === venueId && o.field === field);
const going = (id: string) => seed.groupMembers.filter((m) => m.groupId === id && m.status === "going").length;
const venueById = (id: string) => seed.venues.find((v) => v.id === id)!;
const bgIds = () => new Set(seed.players.filter((p) => p.name !== "Alex" && p.name !== "Maya").map((p) => p.id));
const nyAt = (iso: string, day: number, hour: number) => {
  const p = nyParts(new Date(iso));
  return p.month === 11 && p.day === day && p.hour === hour && p.minute === 0;
};

describe("real seed: venues", () => {
  it("has exactly the venue ids of venues.json", () => {
    expect(seed.venues.map((v) => v.id).sort()).toEqual([...realIds].sort());
  });

  it("keeps name, lat/lng and sports from venues.json", () => {
    const ok = real.venues.every((r) => {
      const v = venueById(r.id);
      return !!v && v.name === r.name && v.lat === r.lat && v.lng === r.lng && JSON.stringify(v.sports) === JSON.stringify(r.sports);
    });
    expect(ok).toBe(true);
  });

  it("flags every venue as demo", () => {
    expect(seed.venues.every((v) => v.isDemo)).toBe(true);
  });

  it("leaves no fictional venue id anywhere in the output", () => {
    const json = JSON.stringify(seed);
    for (const id of ["venue_riverside", "venue_community_gym", "venue_eastside_turf"]) {
      expect(json.includes(id)).toBe(false);
    }
  });

  it("gives at least 10 of 14 venues readable opening hours", () => {
    expect(seed.venues).toHaveLength(14);
    const readable = seed.venues.filter((v) => parseHours(v.openingHours).kind !== "unknown");
    expect(readable.length).toBeGreaterThanOrEqual(10);
  });
});

describe("real seed: observations", () => {
  const status = (venueId: string, f: FieldKey) => computeStatus(obsFor(venueId, f), NOW);

  it("gives every venue at least one demo observation", () => {
    for (const v of seed.venues) {
      expect(seed.observations.some((o) => o.venueId === v.id && o.source === "demo")).toBe(true);
    }
  });

  it("never verifies a field backed only by demo observations", () => {
    for (const v of seed.venues)
      for (const k of PICTOGRAM_KEYS) {
        const o = obsFor(v.id, k);
        if (o.length > 0 && o.every((x) => x.source === "demo")) expect(computeStatus(o, NOW).verified).toBe(false);
      }
  });

  it("makes yes, partial, no and unverified all appear across venues", () => {
    const seen = new Set<string>();
    for (const v of seed.venues) {
      const summary = venueConfidenceSummary(seed.observations.filter((o) => o.venueId === v.id), NOW);
      for (const k of PICTOGRAM_KEYS) seen.add(summary.pictograms[k].state);
    }
    for (const s of ["yes", "partial", "no", "unverified"]) expect(seen.has(s)).toBe(true);
  });

  it("turns the boston-common AI fact into an ai observation with its source details", () => {
    const o = obsFor("boston-common", "lighting").find((x) => x.source === "ai")!;
    expect(o).toBeDefined();
    expect(o.value).toBe("yes");
    expect(o.sourceUrl).toBe("https://app.tenniscity.org/city/Boston_MA");
    expect(o.sourceName).toBe("Tennis City Boston guide");
    expect(o.quote).toBe("Two lighted hard courts in the heart of downtown");
    expect(o.observedAt).toBe(real.generatedAt);
  });

  it("reads boston-common lighting as an estimated, unverified yes", () => {
    const s = status("boston-common", "lighting");
    expect([s.state, s.estimated, s.verified]).toEqual(["yes", true, false]);
  });

  it("says Estimated by AI in the source text of boston-common lighting", () => {
    expect(statusSourceText(status("boston-common", "lighting"), NOW).includes("Estimated by AI")).toBe(true);
  });
});

describe("real seed: events", () => {
  it("has at least 3 events", () => {
    expect(seed.events.length).toBeGreaterThanOrEqual(3);
  });

  it("marks demo events with a (demo) source name and an example.org URL", () => {
    const demo = seed.events.filter((e) => e.sourceName.endsWith("(demo)"));
    expect(demo.length).toBeGreaterThanOrEqual(3);
    expect(demo.every((e) => e.sourceUrl.startsWith("https://example.org/"))).toBe(true);
  });

  it("puts every event at a real venue", () => {
    expect(seed.events.every((e) => realIds.includes(e.venueId))).toBe(true);
  });
});

describe("real seed: players and charities", () => {
  it("has 16 players with only Alex active, at 460 points", () => {
    expect(seed.players).toHaveLength(16);
    expect(seed.players.filter((p) => p.isActive).map((p) => [p.name, p.points])).toEqual([["Alex", 460]]);
  });

  it("keeps Maya's Accessibility profile", () => {
    expect(seed.players.find((p) => p.name === "Maya")?.needs).toEqual(["path", "entrance", "surface", "toilets"]);
  });

  it("keeps at least 2 charities", () => {
    expect(seed.charities.length).toBeGreaterThanOrEqual(2);
  });
});

describe("real seed: groups", () => {
  it("has between 15 and 25 groups", () => {
    expect(seed.groups.length).toBeGreaterThanOrEqual(15);
    expect(seed.groups.length).toBeLessThanOrEqual(25);
  });

  it("puts every group at a real venue", () => {
    expect(seed.groups.every((g) => realIds.includes(g.venueId))).toBe(true);
  });

  it("only schedules a sport at venues whose sports include it", () => {
    expect(seed.groups.every((g) => !!venueById(g.venueId)?.sports.includes(g.sport))).toBe(true);
  });

  it("has a full level2 soccer group tomorrow 7:00 PM New York, 14 of 14 going", () => {
    const g = seed.groups.find(
      (x) => x.sport === "soccer" && x.capacity === 14 && going(x.id) === 14 && x.level === "level2" && nyAt(x.startsAt, 17, 19),
    );
    expect(g).toBeDefined();
  });

  it("has a beginners pick-up basketball group today 6:00 PM New York, 7 of 10 going", () => {
    const g = seed.groups.find(
      (x) => x.sport === "basketball" && !!x.beginnerFriendly && x.capacity === 10 && going(x.id) === 7 && nyAt(x.startsAt, 16, 18),
    );
    expect(g).toBeDefined();
  });

  it("uses only background players as members", () => {
    const bg = bgIds();
    expect(seed.groupMembers.every((m) => bg.has(m.playerId))).toBe(true);
  });

  it("never fills a group beyond its capacity", () => {
    for (const grp of seed.groups) {
      expect(seed.groupMembers.filter((m) => m.groupId === grp.id).length).toBeLessThanOrEqual(grp.capacity);
    }
  });

  it("has unique ids in every table", () => {
    for (const rows of Object.values(seed)) {
      const ids = (rows as { id: string }[]).map((r) => r.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("is deterministic", () => {
    expect(buildSeed(NOW)).toEqual(seed);
  });
});
