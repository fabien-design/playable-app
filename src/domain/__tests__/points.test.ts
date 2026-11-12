import {
  applyPoints,
  canCheckIn,
  DONATION,
  donationProgress,
  POINTS,
  answerToObservation,
  goalsProgress,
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

describe("goalsProgress", () => {
  it("counts Check-ins today and answers this month in New York time", () => {
    const now = new Date("2026-11-10T23:00:00Z"); // Nov 10, 6 PM in New York
    const ledger = [
      { reason: "checkin", createdAt: "2026-11-10T15:00:00Z" },
      { reason: "checkin", createdAt: "2026-11-10T03:00:00Z" }, // Nov 9, 10 PM in New York
      { reason: "answer", createdAt: "2026-11-02T15:00:00Z" },
      { reason: "answer", createdAt: "2026-10-31T15:00:00Z" },
      { reason: "donation", createdAt: "2026-11-10T16:00:00Z" },
    ];
    expect(goalsProgress(ledger, now)).toEqual({ daily: { done: 1, target: 1 }, monthly: { done: 1, target: 10 } });
  });
});
