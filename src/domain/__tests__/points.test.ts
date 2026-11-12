import {
  applyPoints,
  canCheckIn,
  DONATION,
  donationProgress,
  POINTS,
  answerToObservation,
} from "../points";

const NOW = new Date("2026-11-10T23:00:00Z");

describe("Points", () => {
  it("awards Check-in +20 and each answer +10", () => {
    expect(POINTS).toEqual({ checkin: 20, answer: 10, donation: -500 });
    expect(applyPoints(460, POINTS.checkin)).toEqual({ ok: true, balance: 480 });
  });

  it("never lets the balance go negative", () => {
    expect(applyPoints(460, POINTS.donation)).toEqual({ ok: false, error: "Not enough Points: 500 needed for a $5 Donation." });
    expect(applyPoints(510, POINTS.donation)).toEqual({ ok: true, balance: 10 });
    expect(applyPoints(500, POINTS.donation)).toEqual({ ok: true, balance: 0 });
  });

  it("shows progress to the next $5", () => {
    expect(DONATION).toEqual({ points: 500, usd: 5 });
    expect(donationProgress(460)).toEqual({ current: 460, target: 500, canGive: false });
    expect(donationProgress(510)).toEqual({ current: 500, target: 500, canGive: true });
  });
});

describe("canCheckIn", () => {
  it("allows one Check-in per Venue every 3 hours", () => {
    expect(canCheckIn(null, NOW)).toEqual({ ok: true });
    const twoHoursAgo = new Date(NOW.getTime() - 2 * 3_600_000).toISOString();
    expect(canCheckIn(twoHoursAgo, NOW)).toEqual({ ok: false, minutesLeft: 60 });
    expect(canCheckIn(new Date(NOW.getTime() - 3 * 3_600_000).toISOString(), NOW)).toEqual({ ok: true });
  });
});

describe("answerToObservation", () => {
  it('maps answers to observation values, "Not sure" to nothing', () => {
    expect(answerToObservation("yes")).toBe("yes");
    expect(answerToObservation("partial")).toBe("partial");
    expect(answerToObservation(null)).toBeNull();
  });
});
