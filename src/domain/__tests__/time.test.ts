import { addDaysNY, daysBetween, nyParts, nyToUtc } from "../time";

describe("time (America/New_York)", () => {
  it("reads the New York calendar date, not the UTC one", () => {
    // 2026-11-11 03:30 UTC is still Nov 10, 10:30 PM in New York (EST, UTC-5).
    const p = nyParts(new Date("2026-11-11T03:30:00Z"));
    expect(p).toMatchObject({ year: 2026, month: 11, day: 10, hour: 22, minute: 30, weekday: 2 });
  });

  it("converts a New York wall time to UTC in winter and summer", () => {
    expect(nyToUtc(2026, 11, 10, 18, 0).toISOString()).toBe("2026-11-10T23:00:00.000Z"); // EST
    expect(nyToUtc(2026, 7, 4, 18, 0).toISOString()).toBe("2026-07-04T22:00:00.000Z"); // EDT
  });

  it("handles the DST switch days", () => {
    // 2026-03-08: clocks go forward at 2 AM. 10 AM is EDT.
    expect(nyToUtc(2026, 3, 8, 10, 0).toISOString()).toBe("2026-03-08T14:00:00.000Z");
    // 2026-11-01: clocks go back at 2 AM. 10 AM is EST.
    expect(nyToUtc(2026, 11, 1, 10, 0).toISOString()).toBe("2026-11-01T15:00:00.000Z");
  });

  it("adds calendar days in New York and normalizes month ends", () => {
    expect(addDaysNY(new Date("2026-11-11T03:30:00Z"), 1)).toEqual({ year: 2026, month: 11, day: 11 });
    expect(addDaysNY(new Date("2026-12-31T15:00:00Z"), 1)).toEqual({ year: 2027, month: 1, day: 1 });
  });

  it("counts whole days between two instants", () => {
    expect(daysBetween(new Date("2026-11-07T12:00:00Z"), new Date("2026-11-10T13:00:00Z"))).toBe(3);
  });
});
