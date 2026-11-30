// The phone is set to Paris (jest.globalSetup.js): every time must still be Boston time.

import { inviteText, weeklySeries } from "../groupSeries";
import { nyParts } from "../time";

const START = "2026-10-27T22:00:00.000Z"; // Tue 6:00 PM EDT

describe("weeklySeries", () => {
  it("returns exactly count ISO strings", () => {
    expect(weeklySeries(START, 3).length).toBe(3);
  });

  it("starts with the input instant", () => {
    expect(weeklySeries(START, 2)[0]).toBe(START);
  });

  it("returns valid ISO strings", () => {
    const all = weeklySeries(START, 4);
    expect(all.every((s) => new Date(s).toISOString() === s)).toBe(true);
  });

  it("keeps the same New York hour and minute", () => {
    const first = nyParts(new Date(START));
    const ok = weeklySeries(START, 4).every((s) => {
      const p = nyParts(new Date(s));
      return p.hour === first.hour && p.minute === first.minute;
    });
    expect(ok).toBe(true);
  });

  it("spaces sessions 7 New York calendar days apart", () => {
    const list = weeklySeries("2026-10-20T22:00:00.000Z", 4).map((s) => nyParts(new Date(s)));
    const days = list.map((p) => Date.UTC(p.year, p.month - 1, p.day) / 86400000);
    const ok = days.every((d, i) => i === 0 || d - days[i - 1] === 7);
    expect(ok).toBe(true);
  });

  it("keeps 6:00 PM New York after the November DST change", () => {
    expect(weeklySeries(START, 2)[1]).toBe("2026-11-03T23:00:00.000Z");
  });

  it("keeps 6:00 PM New York after the March DST change", () => {
    expect(weeklySeries("2027-03-09T23:00:00.000Z", 2)[1]).toBe("2027-03-16T22:00:00.000Z");
  });

  it("throws RangeError for count 1", () => {
    expect(() => weeklySeries(START, 1)).toThrow(RangeError);
  });

  it("throws RangeError for count 5", () => {
    expect(() => weeklySeries(START, 5)).toThrow(RangeError);
  });

  it("accepts count 2", () => {
    expect(() => weeklySeries(START, 2)).not.toThrow();
  });

  it("accepts count 3", () => {
    expect(() => weeklySeries(START, 3)).not.toThrow();
  });

  it("accepts count 4", () => {
    expect(() => weeklySeries(START, 4)).not.toThrow();
  });
});

describe("inviteText", () => {
  const text = inviteText({
    title: "Sunday Pickup",
    venueName: "Hoyt Field",
    startsAt: "2026-11-10T23:00:00.000Z",
  });

  it("includes the title", () => {
    expect(text.includes("Sunday Pickup")).toBe(true);
  });

  it("includes the Venue name", () => {
    expect(text.includes("Hoyt Field")).toBe(true);
  });

  it("shows the time as 6:00 PM in New York time on a Paris phone", () => {
    expect(text.includes("6:00 PM")).toBe(true);
  });

  it("ends with the Sport Near Me call to action", () => {
    expect(text.endsWith("Find it on Sport Near Me.")).toBe(true);
  });

  it("contains no at sign", () => {
    expect(text.includes("@")).toBe(false);
  });

  it("contains no phone-number-like digit sequence", () => {
    expect(/\d[\d\s().-]{6,}\d/.test(text)).toBe(false);
  });
});
