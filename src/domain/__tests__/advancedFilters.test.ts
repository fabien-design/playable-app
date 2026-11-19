import { applyAdvancedFilters, countActive, EMPTY_ADVANCED_FILTERS, type AdvancedFilters, type FilterableVenue } from "../advancedFilters";
import { PICTOGRAM_KEYS, type PictogramKey } from "../catalog";
import type { FieldStatus } from "../confidence";
import { parseHours } from "../hours";

type Kind = "verifiedYes" | "estimatedYes" | "partial" | "no" | "unverified";

function fs(kind: Kind): FieldStatus {
  const base = { confidence: 0.8, lastConfirmedAt: null, topSource: null };
  switch (kind) {
    case "verifiedYes":
      return { ...base, state: "yes", verified: true, estimated: false } as FieldStatus;
    case "estimatedYes":
      return { ...base, state: "yes", verified: false, estimated: true } as FieldStatus;
    case "partial":
      return { ...base, state: "partial", verified: true, estimated: false } as FieldStatus;
    case "no":
      return { ...base, state: "no", verified: true, estimated: false } as FieldStatus;
    default:
      return { ...base, state: "unverified", verified: false, estimated: false } as FieldStatus;
  }
}

function pictos(all: Kind, over: Partial<Record<PictogramKey, Kind>> = {}): Record<PictogramKey, FieldStatus> {
  const out = {} as Record<PictogramKey, FieldStatus>;
  for (const k of PICTOGRAM_KEYS) out[k] = fs(over[k] ?? all);
  return out;
}

function venue(id: string, o: Partial<FilterableVenue> = {}): FilterableVenue {
  return {
    id,
    indoor: false,
    surfaceLabel: "Grass",
    schedule: parseHours("24/7"),
    pictograms: pictos("verifiedYes"),
    ...o,
  };
}

const REQ: readonly PictogramKey[] = ["path", "entrance"];
const f = (o: Partial<AdvancedFilters>): AdvancedFilters => ({ ...EMPTY_ADVANCED_FILTERS, ...o });
const ids = (vs: FilterableVenue[]) => vs.map((v) => v.id);

describe("applyAdvancedFilters", () => {
  const mixed = [
    venue("a", { pictograms: pictos("estimatedYes") }),
    venue("b", { pictograms: pictos("no") }),
    venue("c"),
  ];

  it("empty filters keep every venue in order", () => {
    expect(ids(applyAdvancedFilters(mixed, EMPTY_ADVANCED_FILTERS, REQ))).toEqual(["a", "b", "c"]);
  });

  it("verifiedOnly keeps a venue with Player-confirmed Yes on all required pictograms", () => {
    expect(ids(applyAdvancedFilters([venue("ok")], f({ verifiedOnly: true }), REQ))).toEqual(["ok"]);
  });

  it("verifiedOnly rejects estimated Yes", () => {
    const v = venue("x", { pictograms: pictos("estimatedYes") });
    expect(applyAdvancedFilters([v], f({ verifiedOnly: true }), REQ)).toHaveLength(0);
  });

  it("verifiedOnly rejects Partial", () => {
    const v = venue("x", { pictograms: pictos("verifiedYes", { entrance: "partial" }) });
    expect(applyAdvancedFilters([v], f({ verifiedOnly: true }), REQ)).toHaveLength(0);
  });

  it("verifiedOnly rejects No", () => {
    const v = venue("x", { pictograms: pictos("verifiedYes", { path: "no" }) });
    expect(applyAdvancedFilters([v], f({ verifiedOnly: true }), REQ)).toHaveLength(0);
  });

  it("verifiedOnly rejects Unverified", () => {
    const v = venue("x", { pictograms: pictos("verifiedYes", { path: "unverified" }) });
    expect(applyAdvancedFilters([v], f({ verifiedOnly: true }), REQ)).toHaveLength(0);
  });

  it("verifiedOnly ignores non-required pictograms", () => {
    const v = venue("x", { pictograms: pictos("verifiedYes", { sensory: "no" }) });
    expect(applyAdvancedFilters([v], f({ verifiedOnly: true }), REQ)).toHaveLength(1);
  });

  it("lit keeps verified Yes lighting", () => {
    expect(applyAdvancedFilters([venue("x")], f({ lit: true }), REQ)).toHaveLength(1);
  });

  it("lit rejects unverified lighting", () => {
    const v = venue("x", { pictograms: pictos("verifiedYes", { lighting: "unverified" }) });
    expect(applyAdvancedFilters([v], f({ lit: true }), REQ)).toHaveLength(0);
  });

  it("lit rejects No lighting", () => {
    const v = venue("x", { pictograms: pictos("verifiedYes", { lighting: "no" }) });
    expect(applyAdvancedFilters([v], f({ lit: true }), REQ)).toHaveLength(0);
  });

  it("lit alone keeps estimated Yes lighting", () => {
    const v = venue("x", { pictograms: pictos("verifiedYes", { lighting: "estimatedYes" }) });
    expect(applyAdvancedFilters([v], f({ lit: true }), REQ)).toHaveLength(1);
  });

  it("lit with verifiedOnly rejects estimated Yes lighting", () => {
    const v = venue("x", { pictograms: pictos("verifiedYes", { lighting: "estimatedYes" }) });
    expect(applyAdvancedFilters([v], f({ lit: true, verifiedOnly: true }), REQ)).toHaveLength(0);
  });

  it("lit with verifiedOnly keeps verified Yes lighting", () => {
    expect(applyAdvancedFilters([venue("x")], f({ lit: true, verifiedOnly: true }), REQ)).toHaveLength(1);
  });

  it("indoor keeps only indoor venues", () => {
    const vs = [venue("in", { indoor: true }), venue("out", { indoor: false })];
    expect(ids(applyAdvancedFilters(vs, f({ indoor: true }), REQ))).toEqual(["in"]);
  });

  it("surface matches case-insensitively", () => {
    const vs = [venue("g", { surfaceLabel: "Grass" }), venue("c", { surfaceLabel: "Clay" })];
    expect(ids(applyAdvancedFilters(vs, f({ surface: "gRASS" }), REQ))).toEqual(["g"]);
  });

  it("surface does not match partial labels", () => {
    const vs = [venue("g", { surfaceLabel: "Grass" })];
    expect(applyAdvancedFilters(vs, f({ surface: "Gras" }), REQ)).toHaveLength(0);
  });

  it("surface never matches a null surfaceLabel", () => {
    const vs = [venue("n", { surfaceLabel: null })];
    expect(applyAdvancedFilters(vs, f({ surface: "null" }), REQ)).toHaveLength(0);
  });

  it("null or undefined surface filter is inactive", () => {
    const vs = [venue("n", { surfaceLabel: null })];
    expect(applyAdvancedFilters(vs, f({ surface: null }), REQ)).toHaveLength(1);
    expect(applyAdvancedFilters(vs, f({ surface: undefined }), REQ)).toHaveLength(1);
  });

  describe("openAt", () => {
    const hours = parseHours("Mo-Su 08:00-20:00");
    // 2026-07-15 23:00Z = 7:00 PM New York (open); read as UTC it would look closed.
    const openNY = new Date("2026-07-15T23:00:00Z");
    // 2026-07-15 08:00Z = 4:00 AM New York (closed).
    const closedNY = new Date("2026-07-15T08:00:00Z");

    it("keeps a venue open at that New York time", () => {
      const v = venue("o", { schedule: hours });
      expect(applyAdvancedFilters([v], f({ openAt: openNY }), REQ)).toHaveLength(1);
    });

    it("rejects a venue closed at that New York time", () => {
      const v = venue("c", { schedule: hours });
      expect(applyAdvancedFilters([v], f({ openAt: closedNY }), REQ)).toHaveLength(0);
    });

    it("rejects a venue with unknown hours", () => {
      const v = venue("u", { schedule: parseHours(null) });
      expect(applyAdvancedFilters([v], f({ openAt: openNY }), REQ)).toHaveLength(0);
    });

    it("keeps a 24/7 venue", () => {
      expect(applyAdvancedFilters([venue("a")], f({ openAt: closedNY }), REQ)).toHaveLength(1);
    });

    it("null openAt is inactive", () => {
      const v = venue("u", { schedule: parseHours(null) });
      expect(applyAdvancedFilters([v], f({ openAt: null }), REQ)).toHaveLength(1);
    });
  });

  it("combines filters with AND", () => {
    const vs = [
      venue("both", { indoor: true, surfaceLabel: "Clay" }),
      venue("indoorOnly", { indoor: true, surfaceLabel: "Grass" }),
      venue("clayOnly", { indoor: false, surfaceLabel: "Clay" }),
    ];
    expect(ids(applyAdvancedFilters(vs, f({ indoor: true, surface: "clay" }), REQ))).toEqual(["both"]);
  });

  it("preserves input order of survivors", () => {
    const vs = [venue("z", { indoor: true }), venue("m", { indoor: false }), venue("a", { indoor: true })];
    expect(ids(applyAdvancedFilters(vs, f({ indoor: true }), REQ))).toEqual(["z", "a"]);
  });

  it("returns a new array even for empty filters", () => {
    const vs = [venue("a")];
    expect(applyAdvancedFilters(vs, EMPTY_ADVANCED_FILTERS, REQ)).not.toBe(vs);
  });

  it("does not mutate the input array", () => {
    const vs = [venue("a", { indoor: true }), venue("b")];
    const snapshot = [...vs];
    applyAdvancedFilters(vs, f({ indoor: true }), REQ);
    expect(vs).toEqual(snapshot);
    expect(vs).toHaveLength(2);
  });
});

describe("EMPTY_ADVANCED_FILTERS", () => {
  it("has every flag off", () => {
    expect(EMPTY_ADVANCED_FILTERS.verifiedOnly).toBe(false);
    expect(EMPTY_ADVANCED_FILTERS.lit).toBe(false);
    expect(EMPTY_ADVANCED_FILTERS.indoor).toBe(false);
    expect(EMPTY_ADVANCED_FILTERS.surface ?? null).toBeNull();
    expect(EMPTY_ADVANCED_FILTERS.openAt ?? null).toBeNull();
  });
});

describe("countActive", () => {
  it("is 0 for empty filters", () => {
    expect(countActive(EMPTY_ADVANCED_FILTERS)).toBe(0);
  });

  it("counts each boolean filter once", () => {
    expect(countActive(f({ verifiedOnly: true }))).toBe(1);
    expect(countActive(f({ lit: true }))).toBe(1);
    expect(countActive(f({ indoor: true }))).toBe(1);
  });

  it("counts surface and openAt when set", () => {
    expect(countActive(f({ surface: "Clay" }))).toBe(1);
    expect(countActive(f({ openAt: new Date("2026-07-15T23:00:00Z") }))).toBe(1);
  });

  it("is 5 when everything is active", () => {
    expect(countActive({ verifiedOnly: true, lit: true, indoor: true, surface: "Clay", openAt: new Date() })).toBe(5);
  });
});
