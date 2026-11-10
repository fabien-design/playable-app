import { PICTOGRAM_KEYS } from "../catalog";
import { computeStatus, meetsNeeds, requiredNeeds, venueConfidenceSummary, type ObservationInput } from "../confidence";

const NOW = new Date("2026-11-10T14:00:00Z");
const ago = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString();
const obs = (o: Partial<ObservationInput> & Pick<ObservationInput, "value" | "source">, days: number): ObservationInput => ({
  field: "lighting",
  playerId: o.source === "player" ? "player_jordan" : null,
  observedAt: ago(days),
  ...o,
});

describe("computeStatus", () => {
  it("is Unverified with no observation", () => {
    expect(computeStatus([], NOW)).toMatchObject({ state: "unverified", verified: false, estimated: false, confidence: 0 });
  });

  it("makes a recent player Yes verified", () => {
    const s = computeStatus(
      [obs({ value: "yes", source: "player" }, 3), obs({ value: "yes", source: "player", playerId: "player_sam" }, 10)],
      NOW,
    );
    expect(s).toMatchObject({ state: "yes", verified: true, estimated: false });
    expect(s.lastConfirmedAt).toBe(ago(3));
  });

  it("makes an osm-only Yes estimated", () => {
    const s = computeStatus([obs({ value: "yes", source: "osm" }, 10), obs({ value: "yes", source: "city" }, 30)], NOW);
    expect(s).toMatchObject({ state: "yes", verified: false, estimated: true, topSource: "city" });
  });

  it("makes one old osm Yes Unverified", () => {
    expect(computeStatus([obs({ value: "yes", source: "osm" }, 220)], NOW).state).toBe("unverified");
  });

  it("lowers confidence with conflicting answers, down to Unverified", () => {
    const agreeing = computeStatus([obs({ value: "yes", source: "player" }, 20), obs({ value: "yes", source: "player" }, 25)], NOW);
    const conflicting = computeStatus([obs({ value: "yes", source: "player" }, 20), obs({ value: "no", source: "player" }, 25)], NOW);
    expect(conflicting.confidence).toBeLessThan(agreeing.confidence);
    expect(conflicting.state).toBe("unverified");
  });

  it("decays with time (90-day half-life)", () => {
    const fresh = computeStatus([obs({ value: "partial", source: "player" }, 1)], NOW);
    const old = computeStatus([obs({ value: "partial", source: "player" }, 90)], NOW);
    expect(old.confidence).toBeLessThan(fresh.confidence);
    // weight 1.0 × 0.5 = 0.5 → evidence 1 − e^−0.5
    expect(old.confidence).toBeCloseTo(1 - Math.exp(-0.5), 5);
  });

  it("stops counting a player Yes as verified after 180 days", () => {
    const s = computeStatus(
      [
        obs({ value: "yes", source: "player" }, 185),
        obs({ value: "yes", source: "manager" }, 190),
        obs({ value: "yes", source: "city" }, 10),
        obs({ value: "yes", source: "osm" }, 12),
      ],
      NOW,
    );
    expect(s).toMatchObject({ state: "yes", verified: false, estimated: true });
  });

  it("never verifies with a player observation that disagrees with the top value", () => {
    const s = computeStatus(
      [obs({ value: "no", source: "player" }, 100), obs({ value: "yes", source: "manager" }, 2), obs({ value: "yes", source: "player" }, 3)],
      NOW,
    );
    expect(s).toMatchObject({ state: "yes", verified: true });
    const p = computeStatus([obs({ value: "partial", source: "player" }, 150), obs({ value: "yes", source: "osm" }, 2), obs({ value: "yes", source: "city" }, 3)], NOW);
    expect(p).toMatchObject({ state: "yes", verified: false, estimated: true });
  });
});

describe("venueConfidenceSummary", () => {
  it("reports 0 segments and no confirmation without observations", () => {
    const s = venueConfidenceSummary([], NOW);
    expect(s).toMatchObject({ segments: 0, lastConfirmedDaysAgo: null, playerCount: 0 });
    for (const k of PICTOGRAM_KEYS) expect(s.pictograms[k].state).toBe("unverified");
    expect(s.hours.state).toBe("unverified");
  });

  it("counts distinct players of the last 90 days and the most recent player confirmation", () => {
    const rows: ObservationInput[] = [
      { field: "path", value: "yes", source: "player", playerId: "a", observedAt: ago(3) },
      { field: "surface", value: "yes", source: "player", playerId: "b", observedAt: ago(10) },
      { field: "toilets", value: "yes", source: "player", playerId: "a", observedAt: ago(20) },
      { field: "lighting", value: "yes", source: "player", playerId: "c", observedAt: ago(120) },
      { field: "parking", value: "yes", source: "osm", playerId: null, observedAt: ago(1) },
    ];
    const s = venueConfidenceSummary(rows, NOW);
    expect(s.lastConfirmedDaysAgo).toBe(3);
    expect(s.playerCount).toBe(2);
  });

  it("fills segments as round(5 × mean confidence of the 12 pictograms + hours)", () => {
    const fields = [...PICTOGRAM_KEYS, "hours" as const];
    const rows: ObservationInput[] = fields.flatMap((field) =>
      [1, 2, 3, 4].map((d) => ({ field, value: "yes" as const, source: "player" as const, playerId: `p${d}`, observedAt: ago(d) })),
    );
    const s = venueConfidenceSummary(rows, NOW);
    expect(s.meanConfidence).toBeGreaterThan(0.95);
    expect(s.segments).toBe(5);
    const half = venueConfidenceSummary(rows.filter((r) => PICTOGRAM_KEYS.indexOf(r.field as never) < 6), NOW);
    expect(half.segments).toBe(Math.round(5 * half.meanConfidence));
    expect(half.segments).toBeLessThan(5);
  });
});

describe("meetsNeeds / requiredNeeds", () => {
  const status = (state: "yes" | "partial" | "unverified", verified: boolean) =>
    ({ state, verified, estimated: state === "yes" && !verified, confidence: 0.8, lastConfirmedAt: null, topSource: null, observationCount: 1 }) as const;
  const all = (s: ReturnType<typeof status>) => Object.fromEntries(PICTOGRAM_KEYS.map((k) => [k, s])) as never;

  it("uses route, entrance and surface when the Player has no Accessibility profile", () => {
    expect(requiredNeeds([])).toEqual(["path", "entrance", "surface"]);
    expect(requiredNeeds(["toilets"])).toEqual(["toilets"]);
  });

  it("only counts Player-confirmed Yes, never estimated or Unverified", () => {
    expect(meetsNeeds(all(status("yes", true)), ["path", "surface"])).toBe(true);
    expect(meetsNeeds(all(status("yes", false)), ["path"])).toBe(false);
    expect(meetsNeeds(all(status("unverified", false)), ["path"])).toBe(false);
    expect(meetsNeeds(all(status("partial", true)), ["path"])).toBe(false);
    expect(meetsNeeds(all(status("yes", true)), [])).toBe(false);
  });
});

describe("a recent Correction against an unconfirmed state (ADR-0007)", () => {
  const est = [obs({ value: "yes", source: "osm" }, 10), obs({ value: "yes", source: "city" }, 30)];

  it("turns an estimated Yes Unverified, never a confident Yes", () => {
    expect(computeStatus(est, NOW)).toMatchObject({ state: "yes", estimated: true });
    const s = computeStatus([...est, obs({ value: "no", source: "correction" }, 0)], NOW);
    expect(s.state).toBe("unverified");
    expect(s.confidence).toBeLessThan(0.45);
  });

  it("lets the Correction's value win when it is the top value", () => {
    const s = computeStatus([obs({ value: "yes", source: "osm" }, 200), obs({ value: "no", source: "correction" }, 0), obs({ value: "no", source: "correction" }, 1)], NOW);
    expect(s.state).toBe("no");
  });

  it("does not override a fact Players confirmed", () => {
    const confirmed = [obs({ value: "yes", source: "player" }, 2), obs({ value: "yes", source: "player", playerId: "player_sam" }, 5), obs({ value: "yes", source: "player", playerId: "player_luis" }, 8)];
    expect(computeStatus([...confirmed, obs({ value: "no", source: "correction" }, 0)], NOW)).toMatchObject({ state: "yes", verified: true });
  });

  it("stops overriding after 90 days", () => {
    expect(computeStatus([...est, obs({ value: "no", source: "correction" }, 95)], NOW).state).toBe("yes");
  });
});
