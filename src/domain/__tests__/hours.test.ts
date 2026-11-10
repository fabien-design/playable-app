import { closesAt, formatTime, hoursToday, isOpenAt, isOpenAfter, openStatus, parseHours } from "../hours";
import { nyToUtc } from "../time";

// Tuesday Nov 10 2026 and Saturday Nov 14 2026, New York wall times.
const tue = (h: number, m = 0) => nyToUtc(2026, 11, 10, h, m);
const sat = (h: number, m = 0) => nyToUtc(2026, 11, 14, h, m);

describe("parseHours", () => {
  it("parses 24/7", () => {
    const s = parseHours("24/7");
    expect(s.kind).toBe("always");
    expect(isOpenAt(s, tue(3))).toBe(true);
    expect(openStatus(s, tue(3)).label).toBe("Open 24/7");
    expect(closesAt(s, tue(3))).toBeNull();
  });

  it("parses weekly rules with day ranges and lists", () => {
    const s = parseHours("Mo-Fr 06:00-22:00; Sa,Su 08:00-20:00");
    expect(s.kind).toBe("weekly");
    expect(isOpenAt(s, tue(6))).toBe(true);
    expect(isOpenAt(s, tue(5, 59))).toBe(false);
    expect(isOpenAt(s, tue(22))).toBe(false);
    expect(isOpenAt(s, sat(7))).toBe(false);
    expect(isOpenAt(s, sat(19, 59))).toBe(true);
    expect(closesAt(s, tue(12))).toBe(22 * 60);
  });

  it("applies a time range without days to every day", () => {
    const s = parseHours("06:00-22:00");
    expect(isOpenAt(s, sat(6, 30))).toBe(true);
    expect(isOpenAt(s, tue(23))).toBe(false);
  });

  it("approximates sunrise-sunset as 6 AM–8 PM", () => {
    const s = parseHours("sunrise-sunset");
    expect(isOpenAt(s, tue(6))).toBe(true);
    expect(isOpenAt(s, tue(20))).toBe(false);
    expect(hoursToday(s, tue(12))).toBe("6 AM – 8 PM");
  });

  it("lets later rules override earlier ones and supports off", () => {
    const s = parseHours("Mo-Su 08:00-20:00; Su off");
    expect(isOpenAt(s, nyToUtc(2026, 11, 15, 12))).toBe(false);
    expect(isOpenAt(s, sat(12))).toBe(true);
  });

  it("handles a range over midnight", () => {
    const s = parseHours("Fr 20:00-02:00");
    expect(isOpenAt(s, nyToUtc(2026, 11, 13, 23))).toBe(true);
    expect(isOpenAt(s, sat(1))).toBe(true);
    expect(isOpenAt(s, sat(3))).toBe(false);
  });

  it("returns unknown for anything else", () => {
    for (const text of [null, "", "by appointment", "Mo-Fr 9-5", "PH off", "Mo-Xx 06:00-22:00", "Mo 25:00-26:00"]) {
      const s = parseHours(text);
      expect(s.kind).toBe("unknown");
      expect(isOpenAt(s, tue(12))).toBeNull();
      expect(openStatus(s, tue(12))).toEqual({ open: null, label: "Hours unknown" });
      expect(hoursToday(s, tue(12))).toBe("Hours unknown");
    }
  });
});

describe("display", () => {
  const s = parseHours("Mo-Fr 06:00-22:00; Sa 08:00-18:00");

  it('says "Open · till 10 PM" while open', () => {
    expect(openStatus(s, tue(18))).toEqual({ open: true, label: "Open · till 10 PM" });
  });

  it('says "Closed · opens 6 AM" before opening, with the day when not today', () => {
    expect(openStatus(s, tue(5))).toEqual({ open: false, label: "Closed · opens 6 AM" });
    expect(openStatus(s, sat(19))).toEqual({ open: false, label: "Closed · opens Mon 6 AM" });
    expect(openStatus(s, nyToUtc(2026, 11, 13, 23))).toEqual({ open: false, label: "Closed · opens Sat 8 AM" });
  });

  it("shows today's hours for the facts row", () => {
    expect(hoursToday(s, tue(12))).toBe("6 AM – 10 PM");
    expect(hoursToday(s, nyToUtc(2026, 11, 15, 12))).toBe("Closed today");
  });

  it("uses the 12-hour clock", () => {
    expect(formatTime(0)).toBe("12 AM");
    expect(formatTime(6 * 60 + 30)).toBe("6:30 AM");
    expect(formatTime(12 * 60)).toBe("12 PM");
    expect(formatTime(22 * 60)).toBe("10 PM");
    expect(formatTime(24 * 60)).toBe("12 AM");
  });

  it("checks openAfter on the evaluated day", () => {
    expect(isOpenAfter(s, tue(9), "20:00")).toBe(true);
    expect(isOpenAfter(s, sat(9), "20:00")).toBe(false);
    expect(isOpenAfter(parseHours(null), tue(9), "20:00")).toBeNull();
  });

  it("evaluates in New York whatever the instant", () => {
    // 2026-11-11 02:30 UTC = Tue Nov 10, 9:30 PM in New York: still open.
    expect(isOpenAt(s, new Date("2026-11-11T02:30:00Z"))).toBe(true);
  });
});
