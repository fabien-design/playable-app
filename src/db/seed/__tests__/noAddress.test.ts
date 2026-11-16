import real from "../ai/venues.json";

const NOW = new Date("2026-11-16T14:00:00Z");
const mk = (id: string, extra: Record<string, unknown>) => ({
  id,
  name: `No Address ${id}`,
  lat: 42.35,
  lng: -71.06,
  sports: ["basketball"],
  facts: [],
  events: [],
  sources: [{ url: "https://urbnparks.com/s", name: "urbnparks.com" }],
  ...extra,
});
const synthetic = [mk("noaddr-missing", {}), mk("noaddr-empty", { address: "" })];

const load = () => {
  let out!: typeof import("../data");
  jest.isolateModules(() => {
    jest.doMock("../ai/venues.json", () => ({ ...real, venues: [...real.venues, ...synthetic] }));
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    out = require("../data");
  });
  jest.dontMock("../ai/venues.json");
  return out.buildSeed(NOW);
};

describe("venues without an address", () => {
  it("does not throw", () => {
    expect(() => load()).not.toThrow();
  });

  it("keeps both venues and puts them in Boston", () => {
    const s = load();
    for (const id of ["noaddr-missing", "noaddr-empty"]) {
      const v = s.venues.find((x) => x.id === id);
      expect(v !== undefined).toBe(true);
      expect(v?.city === "Boston").toBe(true);
    }
  });

  it("gives every venue a non-empty city", () => {
    const s = load();
    expect(s.venues.every((v) => typeof v.city === "string" && v.city.trim().length > 0)).toBe(true);
  });

  it("is deterministic", () => {
    expect(load()).toEqual(load());
  });
});
