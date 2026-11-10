import { BOSTON_CENTER, formatMiles, haversineMi, isNearBoston } from "../distance";

describe("distance", () => {
  it("computes haversine distances in miles", () => {
    expect(haversineMi(BOSTON_CENTER, BOSTON_CENTER)).toBe(0);
    // Downtown Boston → Harvard Square ≈ 3.4 mi as the crow flies.
    expect(haversineMi(BOSTON_CENTER, { lat: 42.3736, lng: -71.1190 })).toBeCloseTo(3.4, 0);
    // Boston → New York City ≈ 190 mi.
    expect(haversineMi(BOSTON_CENTER, { lat: 40.7128, lng: -74.006 })).toBeGreaterThan(185);
  });

  it('formats "0.4 mi" with one decimal under 10 mi', () => {
    expect(formatMiles(0.37)).toBe("0.4 mi");
    expect(formatMiles(0.02)).toBe("0.1 mi");
    expect(formatMiles(9.94)).toBe("9.9 mi");
    expect(formatMiles(12.4)).toBe("12 mi");
  });

  it("tells whether a position is in the Boston area", () => {
    expect(isNearBoston({ lat: 42.39, lng: -71.1 })).toBe(true);
    expect(isNearBoston({ lat: 37.42, lng: -122.08 })).toBe(false); // emulator default
  });
});
