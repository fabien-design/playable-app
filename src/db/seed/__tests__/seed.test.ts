import { PICTOGRAM_KEYS, type FieldKey } from "@/domain/catalog";
import { nyParts } from "@/domain/time";

import type { NewObservation, ObservationSource } from "../../schema";
import { buildSeed } from "../data";
import { PROFILES, PROFILE_STATE, type ProfileName } from "../observations";

// Tuesday, Nov 10 2026, 9:00 AM in New York.
const NOW = new Date("2026-11-10T14:00:00Z");
const seed = buildSeed(NOW);

// Test-only copy of the Confidence rule of docs/DATA.md (the real one lands with its slice).
const SOURCE_WEIGHT: Record<ObservationSource, number> = {
  manager: 1.2,
  player: 1.0,
  city: 0.9,
  osm: 0.6,
  demo: 0.6,
  correction: 1.0,
};
function stateOf(obs: NewObservation[], now = NOW) {
  const byValue = new Map<string, number>();
  let total = 0;
  for (const o of obs) {
    const age = (now.getTime() - new Date(o.observedAt).getTime()) / 86_400_000;
    const w = SOURCE_WEIGHT[o.source] * 0.5 ** (age / 90);
    byValue.set(o.value, (byValue.get(o.value) ?? 0) + w);
    total += w;
  }
  if (total === 0) return { state: "unverified", verified: false };
  const [top, topW] = [...byValue.entries()].sort((a, b) => b[1] - a[1])[0];
  const confidence = (topW / total) * (1 - Math.exp(-total));
  if (confidence < 0.45) return { state: "unverified", verified: false };
  const verified = obs.some(
    (o) =>
      o.value === top &&
      (o.source === "player" || o.source === "manager") &&
      (now.getTime() - new Date(o.observedAt).getTime()) / 86_400_000 <= 180,
  );
  return { state: top, verified };
}
const obsFor = (venueId: string, field: FieldKey) =>
  seed.observations.filter((o) => o.venueId === venueId && o.field === field);

describe("seed", () => {
  it("matches the Profile debug line: 30 venues · 25 groups · Alex · 460 points", () => {
    expect(seed.venues).toHaveLength(30);
    expect(seed.groups).toHaveLength(25);
    const active = seed.players.filter((p) => p.isActive);
    expect(active.map((p) => [p.name, p.points])).toEqual([["Alex", 460]]);
  });

  it("has Alex, Maya and 14 background players; Maya has her Accessibility profile", () => {
    expect(seed.players).toHaveLength(16);
    const maya = seed.players.find((p) => p.name === "Maya");
    expect(maya?.needs).toEqual(["path", "entrance", "surface", "toilets"]);
    expect(maya?.points).toBe(120);
  });

  it("has unique ids in every table", () => {
    for (const rows of Object.values(seed)) {
      const ids = (rows as { id: string }[]).map((r) => r.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("only references rows that exist", () => {
    const players = new Set(seed.players.map((p) => p.id));
    const venues = new Set(seed.venues.map((v) => v.id));
    const groups = new Set(seed.groups.map((g) => g.id));
    for (const o of seed.observations) {
      expect(venues.has(o.venueId)).toBe(true);
      if (o.playerId) expect(players.has(o.playerId)).toBe(true);
    }
    for (const g of seed.groups) {
      expect(venues.has(g.venueId)).toBe(true);
      expect(players.has(g.organizerId)).toBe(true);
    }
    for (const m of seed.groupMembers) {
      expect(groups.has(m.groupId)).toBe(true);
      expect(players.has(m.playerId)).toBe(true);
    }
    for (const e of seed.events) expect(venues.has(e.venueId)).toBe(true);
    for (const l of seed.pointsLedger) expect(players.has(l.playerId)).toBe(true);
  });

  it("keeps each Player's points equal to their ledger", () => {
    for (const p of seed.players) {
      const sum = seed.pointsLedger.filter((l) => l.playerId === p.id).reduce((s, l) => s + l.delta, 0);
      expect(sum).toBe(p.points);
    }
  });

  it("uses fictional demo data with example.org sources", () => {
    expect(seed.venues.every((v) => v.isDemo)).toBe(true);
    expect(seed.events.length).toBeGreaterThanOrEqual(6);
    expect(seed.events.length).toBeLessThanOrEqual(8);
    expect(seed.events.every((e) => e.sourceUrl.startsWith("https://example.org/"))).toBe(true);
    expect(seed.charities.length).toBeGreaterThanOrEqual(2);
  });

  it("gives each profile its intended state under the Confidence rule, at any age jitter", () => {
    for (const name of Object.keys(PROFILES) as ProfileName[]) {
      for (const pick of ["min", "max"] as const) {
        const obs = PROFILES[name].map((o, i) => ({
          id: `t${i}`,
          venueId: "v",
          field: "path" as const,
          value: o.value,
          source: o.source,
          observedAt: new Date(NOW.getTime() - (pick === "min" ? o.age[0] : o.age[1]) * 86_400_000).toISOString(),
        }));
        expect([name, pick, stateOf(obs)]).toEqual([name, pick, PROFILE_STATE[name]]);
      }
    }
  });

  it("makes every Pictogram state appear, including an estimated Yes", () => {
    const seen = new Set<string>();
    for (const v of seed.venues)
      for (const k of PICTOGRAM_KEYS) {
        const s = stateOf(obsFor(v.id, k));
        seen.add(s.state === "yes" ? (s.verified ? "yes" : "yes-estimated") : s.state);
      }
    expect([...seen].sort()).toEqual(["no", "partial", "unverified", "yes", "yes-estimated"]);
  });

  it("gives Riverside Park Courts the states of the mockup", () => {
    const states = Object.fromEntries(PICTOGRAM_KEYS.map((k) => [k, stateOf(obsFor("venue_riverside", k)).state]));
    expect(states).toEqual({
      path: "yes",
      entrance: "yes",
      surface: "yes",
      toilets: "yes",
      changing_rooms: "partial",
      parking: "partial",
      seating: "yes",
      lighting: "yes",
      low_vision: "unverified",
      deaf_hoh: "unverified",
      sensory: "partial",
      adapted_equipment: "no",
    });
    // "Confirmed 3 days ago by 4 players"
    const byPlayers = seed.observations.filter((o) => o.venueId === "venue_riverside" && o.source === "player");
    const newest = Math.min(...byPlayers.map((o) => (NOW.getTime() - new Date(o.observedAt).getTime()) / 86_400_000));
    expect(Math.round(newest)).toBe(3);
    expect(new Set(byPlayers.map((o) => o.playerId)).size).toBe(4);
  });

  it("makes lighting Yes for indoor Venues and gives about 60% of Venues an hours observation", () => {
    for (const v of seed.venues.filter((x) => x.indoor)) expect(stateOf(obsFor(v.id, "lighting")).state).toBe("yes");
    const withHours = new Set(seed.observations.filter((o) => o.field === "hours").map((o) => o.venueId));
    expect(withHours.size / seed.venues.length).toBeGreaterThanOrEqual(0.5);
    expect(withHours.size / seed.venues.length).toBeLessThanOrEqual(0.7);
  });

  it("seeds the three Groups of the mockups, with today and tomorrow in New York", () => {
    const going = (id: string) => seed.groupMembers.filter((m) => m.groupId === id && m.status === "going").length;
    const g = Object.fromEntries(seed.groups.map((x) => [x.id, x]));

    const pickup = g.group_riverside_pickup;
    expect(nyParts(new Date(pickup.startsAt))).toMatchObject({ month: 11, day: 10, hour: 18, minute: 0 });
    expect([going(pickup.id), pickup.capacity, pickup.beginnerFriendly]).toEqual([7, 10, true]);

    const wheel = g.group_community_gym_wheelchair;
    expect(nyParts(new Date(wheel.startsAt))).toMatchObject({ weekday: 6, day: 14, hour: 10 });
    expect([going(wheel.id), wheel.capacity, wheel.adaptive]).toEqual([9, 12, true]);

    const soccer = g.group_eastside_soccer;
    expect(soccer.title).toBe("Soccer 7v7");
    expect(nyParts(new Date(soccer.startsAt))).toMatchObject({ day: 11, hour: 19 });
    expect([going(soccer.id), soccer.capacity, soccer.level]).toEqual([14, 14, "level2"]);
  });

  it("never fills a Group beyond its capacity, and keeps every Group within 10 days", () => {
    for (const grp of seed.groups) {
      const n = seed.groupMembers.filter((m) => m.groupId === grp.id).length;
      expect(n).toBeGreaterThan(0);
      expect(n).toBeLessThanOrEqual(grp.capacity);
      const days = (new Date(grp.startsAt).getTime() - NOW.getTime()) / 86_400_000;
      expect(days).toBeLessThan(10);
    }
  });

  it("is deterministic", () => {
    expect(buildSeed(NOW)).toEqual(seed);
  });
});
