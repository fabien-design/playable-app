import { geocodeAddress, geocodeVenue } from "../geocode";

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body }) as unknown as Response;

describe("geocodeAddress", () => {
  it("calls Nominatim with the encoded address and User-Agent only", async () => {
    const fetch = jest.fn().mockResolvedValue(ok([{ lat: "42.37", lon: "-71.06" }]));
    await geocodeAddress("16 Stillman St, Boston", { fetch });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent("16 Stillman St, Boston")}`);
    expect(init.headers["User-Agent"]).toBe("SportNearMeDemoBot/1.0 (education project)");
  });

  it("returns numeric lat/lng from the first result", async () => {
    const fetch = jest.fn().mockResolvedValue(ok([{ lat: "42.37", lon: "-71.06", display_name: "First Place" }, { lat: "1", lon: "2", display_name: "Other" }]));
    expect(await geocodeAddress("x", { fetch })).toEqual({ lat: 42.37, lng: -71.06, label: "First Place" });
  });

  it("returns null on empty results", async () => {
    expect(await geocodeAddress("x", { fetch: jest.fn().mockResolvedValue(ok([])) })).toBeNull();
  });

  it("returns null on HTTP error", async () => {
    const r = { ok: false, status: 500, json: async () => [] } as unknown as Response;
    expect(await geocodeAddress("x", { fetch: jest.fn().mockResolvedValue(r) })).toBeNull();
  });

  it("returns null on network error without throwing", async () => {
    expect(await geocodeAddress("x", { fetch: jest.fn().mockRejectedValue(new Error("net")) })).toBeNull();
  });

  it("returns null on invalid JSON", async () => {
    const r = { ok: true, status: 200, json: async () => { throw new SyntaxError("bad"); } } as unknown as Response;
    expect(await geocodeAddress("x", { fetch: jest.fn().mockResolvedValue(r) })).toBeNull();
  });
});

describe("geocodeAddress logging", () => {
  it("logs each lookup with a [GEO] prefix", async () => {
    const spy = jest.spyOn(console, "log").mockImplementation(() => {});
    await geocodeAddress("x", { fetch: jest.fn().mockResolvedValue(ok([])) });
    const hit = spy.mock.calls.some((c) => typeof c[0] === "string" && c[0].startsWith("[GEO]"));
    spy.mockRestore();
    expect(hit).toBe(true);
  });
});

const hit = (name: string) => ok([{ lat: "42.3", lon: "-71.1", display_name: name }]);
const qOf = (call: unknown[]) => new URL(call[0] as string).searchParams.get("q");

describe("geocodeVenue", () => {
  it("uses only the address query when it hits", async () => {
    const fetch = jest.fn().mockResolvedValue(hit("Found"));
    const r = await geocodeVenue({ name: "Cutillo Park", address: "16 Stillman St, Boston, MA, United States" }, { fetch });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(qOf(fetch.mock.calls[0])).toBe("16 Stillman St, Boston, MA, United States");
    expect(r).toEqual({ lat: 42.3, lng: -71.1, label: "Found", query: "16 Stillman St, Boston, MA, United States" });
  });

  it("appends MA to an address without a state", async () => {
    const fetch = jest.fn().mockResolvedValue(hit("Found"));
    await geocodeVenue({ name: "X", address: "16 Stillman St, Boston" }, { fetch });
    expect(qOf(fetch.mock.calls[0])).toBe("16 Stillman St, Boston, MA");
  });

  it("falls back to the name query when the address misses", async () => {
    const fetch = jest.fn().mockResolvedValueOnce(ok([])).mockResolvedValueOnce(hit("Park"));
    const r = await geocodeVenue({ name: "Cutillo Park", address: "Boston, MA" }, { fetch });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(qOf(fetch.mock.calls[1])).toBe("Cutillo Park, Boston, MA");
    expect(r?.query).toBe("Cutillo Park, Boston, MA");
  });

  it("uses only the name query when there is no address", async () => {
    const fetch = jest.fn().mockResolvedValue(hit("Park"));
    const r = await geocodeVenue({ name: "Cutillo Park", address: null }, { fetch });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(qOf(fetch.mock.calls[0])).toBe("Cutillo Park, Boston, MA");
    expect(r?.query).toBe("Cutillo Park, Boston, MA");
  });

  it("returns null when every query misses", async () => {
    const fetch = jest.fn().mockResolvedValue(ok([]));
    expect(await geocodeVenue({ name: "Nowhere", address: "Boston, MA" }, { fetch })).toBeNull();
  });

  it("returns null without throwing when fetch rejects", async () => {
    const fetch = jest.fn().mockRejectedValue(new Error("net"));
    expect(await geocodeVenue({ name: "Nowhere", address: "Boston, MA" }, { fetch })).toBeNull();
  });
});
