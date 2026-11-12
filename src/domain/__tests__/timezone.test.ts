// The phone is set to Paris (jest.globalSetup.js): every time shown must still be Boston time.

import { dayTimeLabel } from "../groups";
import { openStatus, parseHours } from "../hours";
import { nyToUtc } from "../time";

describe("Boston time on a phone set to Paris", () => {
  it("really runs with a Paris clock", () => {
    // 23:00 UTC is midnight in Paris (UTC+1 in November).
    expect(new Date("2026-11-10T23:00:00Z").getHours()).toBe(0);
  });

  it("shows Group times and opening hours in Boston time", () => {
    const now = nyToUtc(2026, 11, 10, 9, 0);
    expect(dayTimeLabel("2026-11-10T23:00:00.000Z", now)).toBe("Today · 6:00 PM");
    expect(openStatus(parseHours("Mo-Su 06:00-22:00"), nyToUtc(2026, 11, 10, 21, 0)).label).toBe("Open · till 10 PM");
  });
});
