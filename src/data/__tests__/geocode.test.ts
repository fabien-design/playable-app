import { geocodeAddress } from "../geocode";

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body }) as unknown as Response;

describe("geocodeAddress", () => {
  it("calls Nominatim with the encoded address and User-Agent only", async () => {
    const fetch = jest.fn().mockResolvedValue(ok([{ lat: "42.37", lon: "-71.06" }]));
    await geocodeAddress("16 Stillman St, Boston", { fetch });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent("16 Stillman St, Boston")}`);
    expect(init.headers["User-Agent"]).toBe("PlayableDemoBot/1.0 (education project)");
  });

  it("returns numeric lat/lng from the first result", async () => {
    const fetch = jest.fn().mockResolvedValue(ok([{ lat: "42.37", lon: "-71.06" }, { lat: "1", lon: "2" }]));
    expect(await geocodeAddress("x", { fetch })).toEqual({ lat: 42.37, lng: -71.06 });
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
