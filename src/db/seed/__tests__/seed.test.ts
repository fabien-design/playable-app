import { PICTOGRAM_KEYS, type FieldKey } from "@/domain/catalog";
import { computeStatus, venueConfidenceSummary } from "@/domain/confidence";
import { parseHours } from "@/domain/hours";
import { nyParts } from "@/domain/time";
import { statusSourceText } from "@/domain/venueText";

import real from "../ai/venues.json";
import { buildSeed } from "../data";
import { factToObservation } from "../observations";

const NOW = new Date("2026-11-16T14:00:00Z"); // Monday 9:00 AM in New York
const seed = buildSeed(NOW);
const realIds = real.venues.map((v) => v.id);
const REAL = real.venues.length;
const TOTAL = REAL + 30;
const isFictional = (v: { name: string }) => v.name.endsWith(" (demo)");
const realVenues = () => seed.venues.filter((v) => realIds.includes(v.id));
const fictionalVenues = () => seed.venues.filter((v) => !realIds.includes(v.id));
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
  it("contains every venue id of venues.json", () => {
    const ids = new Set(seed.venues.map((v) => v.id));
    expect(realIds.every((id) => ids.has(id))).toBe(true);
  });

  it("has venues.json count plus 30 fictional venues, with unique ids", () => {
    expect(seed.venues.length).toBe(TOTAL);
    expect(new Set(seed.venues.map((v) => v.id)).size).toBe(TOTAL);
    expect(realVenues().length).toBe(REAL);
    expect(fictionalVenues().length).toBe(30);
  });

  it("names every fictional venue with a (demo) suffix and no real venue", () => {
    expect(fictionalVenues().every(isFictional)).toBe(true);
    expect(realVenues().some(isFictional)).toBe(false);
    expect(venueById("venue_riverside")?.name).toBe("Riverside Park Courts (demo)");
  });

  it("keeps the old fictional venue ids and positions", () => {
    const r = venueById("venue_riverside");
    expect([r?.lat, r?.lng]).toEqual([42.3612, -71.067]);
    expect(!!venueById("venue_community_gym") && !!venueById("venue_eastside_turf")).toBe(true);
    expect(fictionalVenues().every((v) => v.id.startsWith("venue_"))).toBe(true);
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

  it("gives at least 70% of real venues readable opening hours", () => {
    expect(realVenues()).toHaveLength(REAL);
    const readable = realVenues().filter((v) => parseHours(v.openingHours).kind !== "unknown");
    expect(readable.length).toBeGreaterThanOrEqual(Math.ceil(REAL * 0.7));
  });
});

describe("fictional venues: observations", () => {
  it("carries player and manager sources across fictional venues", () => {
    const fic = new Set(fictionalVenues().map((v) => v.id));
    const srcs = new Set(seed.observations.filter((o) => fic.has(o.venueId)).map((o) => o.source));
    expect(srcs.has("player") && srcs.has("manager")).toBe(true);
  });

  it("has at least one verified pictogram on a fictional venue", () => {
    const ok = fictionalVenues().some((v) =>
      PICTOGRAM_KEYS.some((k) => computeStatus(obsFor(v.id, k), NOW).verified === true),
    );
    expect(ok).toBe(true);
  });

  it("gives every fictional venue at least one observation", () => {
    expect(fictionalVenues().every((v) => seed.observations.some((o) => o.venueId === v.id))).toBe(true);
  });
});

describe("real seed: observations", () => {
  it("only gives real venues demo, ai and city observations, never verified", () => {
    const ids = new Set(realIds);
    const rows = seed.observations.filter((o) => ids.has(o.venueId));
    expect(rows.every((o) => o.source === "demo" || o.source === "ai" || o.source === "city")).toBe(true);
    const verified = realVenues().some((v) => PICTOGRAM_KEYS.some((k) => computeStatus(obsFor(v.id, k), NOW).verified));
    expect(verified).toBe(false);
  });

  const status = (venueId: string, f: FieldKey) => computeStatus(obsFor(venueId, f), NOW);

  it("gives every real venue at least one demo observation", () => {
    for (const v of realVenues()) {
      expect(seed.observations.some((o) => o.venueId === v.id && o.source === "demo")).toBe(true);
    }
  });

  it("never verifies a field backed only by demo observations", () => {
    for (const v of realVenues())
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
    const fact = real.venues
      .find((v) => v.id === "boston-common")!
      .facts.find((f) => f.field === "lighting" && f.method !== "parser")!;
    expect(o.sourceUrl!.startsWith("https://app.tenniscity.org/")).toBe(true);
    expect(o.sourceName).toBe(fact.sourceName);
    expect(o.quote!.trim().length).toBeGreaterThan(0);
    expect(Date.parse(o.observedAt)).toBe(Date.parse(fact.observedAt));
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

describe("factToObservation", () => {
  const base = { field: "lighting", value: "yes", quote: "Lights: Yes", sourceUrl: "https://urbnparks.com/x", sourceName: "urbnparks.com" };
  const AT = "2026-11-01T00:00:00.000Z";

  it("maps a parser fact to a city observation, copying its details", () => {
    const o = factToObservation({ ...base, method: "parser" } as never, "v1");
    expect(o.source).toBe("city");
    expect([o.venueId, o.field, o.value, o.quote, o.sourceUrl, o.sourceName]).toEqual(["v1", "lighting", "yes", "Lights: Yes", base.sourceUrl, "urbnparks.com"]);
    expect(typeof o.observedAt).toBe("string");
  });

  it("maps an AI fact (no method) to an ai observation", () => {
    const o = factToObservation({ ...base, sourceName: "Guide" } as never, "v2");
    expect(o.source).toBe("ai");
    expect([o.venueId, o.field, o.value, o.quote, o.sourceName]).toEqual(["v2", "lighting", "yes", "Lights: Yes", "Guide"]);
    expect(AT).toBeTruthy();
  });
});

describe("extended venues list", () => {
  const synthetic = Array.from({ length: 20 }, (_, i) => ({
    id: `synthetic-${i + 1}`,
    name: `Synthetic Court ${i + 1}`,
    address: "1 Test Street, Boston, MA",
    lat: 42.35 + i * 0.001,
    lng: -71.06 - i * 0.001,
    sports: ["basketball"],
    facts: [{ field: "lighting", value: "yes", quote: "Lights: Yes", sourceUrl: "https://urbnparks.com/s", sourceName: "urbnparks.com", method: "parser" }],
    events: [],
    sources: [{ url: "https://urbnparks.com/s", name: "urbnparks.com" }],
  }));
  const load = () => {
    let out!: typeof import("../data");
    jest.isolateModules(() => {
      jest.doMock("../ai/venues.json", () => ({ ...real, venues: [...real.venues, ...synthetic] }));
      out = require("../data");
    });
    jest.dontMock("../ai/venues.json");
    return out.buildSeed(NOW);
  };
  const ext = load();
  const synIds = new Set(synthetic.map((s) => s.id));

  it("has 34 real plus 30 fictional venues, unique ids", () => {
    expect(ext.venues.length).toBe(real.venues.length + 20 + 30);
    expect(new Set(ext.venues.map((v) => v.id)).size).toBe(ext.venues.length);
  });

  it("gives every synthetic venue a demo observation", () => {
    for (const id of synIds) expect(ext.observations.some((o) => o.venueId === id && o.source === "demo")).toBe(true);
  });

  it("turns the parser lighting fact into a city observation that is not verified", () => {
    for (const id of synIds) {
      const rows = ext.observations.filter((o) => o.venueId === id && o.field === "lighting");
      const city = rows.find((o) => o.source === "city");
      expect(city?.quote).toBe("Lights: Yes");
      expect(computeStatus(rows, NOW).verified).toBe(false);
    }
  });

  it("keeps 15-25 groups at venues offering the sport, deterministic", () => {
    expect(ext.groups.length).toBeGreaterThanOrEqual(15);
    expect(ext.groups.length).toBeLessThanOrEqual(25);
    expect(ext.groups.every((g) => !!ext.venues.find((v) => v.id === g.venueId)?.sports.includes(g.sport))).toBe(true);
    expect(load()).toEqual(ext);
  });
});
