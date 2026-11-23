import { PICTOGRAM_KEYS, type PictogramKey } from "../catalog";
import type { FieldStatus } from "../confidence";
import {
  applyPictogramFilter,
  pictogramFilterCount,
  togglePictogramKey,
  type PictogramFilterable,
} from "../pictogramFilters";

const status = (over: Partial<FieldStatus> = {}): FieldStatus => ({
  state: "yes",
  confidence: 0.9,
  verified: true,
  estimated: false,
  lastConfirmedAt: "2026-11-01T00:00:00Z",
  topSource: null,
  topSourceName: null,
  observationCount: 3,
  ...over,
});

const ESTIMATED = { verified: false, estimated: true, lastConfirmedAt: null } as const;

type V = PictogramFilterable & { id: string };

const venue = (id: string, over: Partial<Record<PictogramKey, FieldStatus>> = {}): V => {
  const pictograms = {} as Record<PictogramKey, FieldStatus>;
  for (const k of PICTOGRAM_KEYS) pictograms[k] = over[k] ?? status();
  return { id, pictograms };
};

const ids = (vs: readonly V[]) => vs.map((v) => v.id);

describe("applyPictogramFilter", () => {
  it("returns all venues, same order and refs, when no key is chosen", () => {
    const vs = [venue("a", { path: status({ state: "no" }) }), venue("b")];
    const out = applyPictogramFilter(vs, []);
    expect(out.length === 2 && out[0] === vs[0] && out[1] === vs[1]).toBe(true);
  });

  it("keeps a venue whose chosen key is a verified yes", () => {
    expect(ids(applyPictogramFilter([venue("a")], ["path"]))).toEqual(["a"]);
  });

  it("drops a venue whose chosen key is an estimated yes", () => {
    const v = venue("a", { path: status(ESTIMATED) });
    expect(applyPictogramFilter([v], ["path"]).length === 0).toBe(true);
  });

  it("drops a yes that is not verified even when estimated is false", () => {
    const v = venue("a", { path: status({ verified: false }) });
    expect(applyPictogramFilter([v], ["path"]).length === 0).toBe(true);
  });

  it("drops an unverified state even if the estimated flag is set", () => {
    const v = venue("a", {
      path: status({ state: "unverified", verified: false, estimated: true }),
    });
    expect(applyPictogramFilter([v], ["path"]).length === 0).toBe(true);
  });

  it("drops an unverified state", () => {
    const v = venue("a", { path: status({ state: "unverified", verified: false, estimated: false }) });
    expect(applyPictogramFilter([v], ["path"]).length === 0).toBe(true);
  });

  it("drops a partial state even if verified", () => {
    const v = venue("a", { path: status({ state: "partial" }) });
    expect(applyPictogramFilter([v], ["path"]).length === 0).toBe(true);
  });

  it("drops a no state even if verified", () => {
    const v = venue("a", { path: status({ state: "no" }) });
    expect(applyPictogramFilter([v], ["path"]).length === 0).toBe(true);
  });

  it("requires every chosen key to pass", () => {
    const both = venue("both");
    const onlyPath = venue("onlyPath", { parking: status({ state: "no" }) });
    const estParking = venue("estParking", { parking: status(ESTIMATED) });
    const out = applyPictogramFilter([both, onlyPath, estParking], ["path", "parking"]);
    expect(ids(out)).toEqual(["both"]);
  });

  it("ignores keys that were not chosen", () => {
    const v = venue("a", { parking: status({ state: "no" }) });
    expect(applyPictogramFilter([v], ["path"]).length === 1).toBe(true);
  });

  it("keeps the input order", () => {
    const vs = [venue("c"), venue("a"), venue("b")];
    expect(ids(applyPictogramFilter(vs, ["path"]))).toEqual(["c", "a", "b"]);
  });

  it("does not mutate the input array or the keys", () => {
    const vs = [venue("a"), venue("b", { path: status({ state: "no" }) })];
    const keys: PictogramKey[] = ["path"];
    const vsCopy = [...vs];
    const keysCopy = [...keys];
    applyPictogramFilter(vs, keys);
    expect(vs.length === 2 && vs[0] === vsCopy[0] && vs[1] === vsCopy[1]).toBe(true);
    expect(keys).toEqual(keysCopy);
  });
});

describe("togglePictogramKey", () => {
  it("adds an absent key", () => {
    expect(togglePictogramKey([], "path")).toEqual(["path"]);
  });

  it("removes a present key", () => {
    expect(togglePictogramKey(["path", "parking"], "path")).toEqual(["parking"]);
  });

  it("returns keys sorted in PICTOGRAM_KEYS order", () => {
    const last = PICTOGRAM_KEYS[PICTOGRAM_KEYS.length - 1];
    const first = PICTOGRAM_KEYS[0];
    expect(togglePictogramKey([last], first)).toEqual([first, last]);
  });

  it("never produces duplicates", () => {
    const out = togglePictogramKey(["path"], "parking");
    expect(new Set(out).size === out.length).toBe(true);
  });

  it("does not mutate its input", () => {
    const input: PictogramKey[] = ["parking"];
    togglePictogramKey(input, "path");
    expect(input).toEqual(["parking"]);
  });

  it("toggling twice restores the original keys", () => {
    expect(togglePictogramKey(togglePictogramKey(["parking"], "path"), "path")).toEqual(["parking"]);
  });
});

describe("pictogramFilterCount", () => {
  it("is 0 for no keys", () => {
    expect(pictogramFilterCount([])).toBe(0);
  });

  it("counts the chosen keys", () => {
    expect(pictogramFilterCount(["path", "parking", "toilets"])).toBe(3);
  });
});
