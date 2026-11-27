import { whyThisQuestion } from "../whyQuestion";

const now = new Date("2026-11-20T15:00:00Z");

describe("whyThisQuestion", () => {
  it("names the days since the last confirmation", () => {
    expect(whyThisQuestion("Lighting", { lastConfirmedAt: "2026-08-18T15:00:00Z", observationCount: 3 }, false, now)).toBe(
      "Lighting was last confirmed 94 days ago, one of the least certain details here.",
    );
  });

  it("says 1 day and today correctly", () => {
    expect(whyThisQuestion("Lighting", { lastConfirmedAt: "2026-11-19T14:00:00Z", observationCount: 1 }, false, now)).toContain("1 day ago");
    expect(whyThisQuestion("Lighting", { lastConfirmedAt: "2026-11-20T10:00:00Z", observationCount: 1 }, false, now)).toContain("today");
  });

  it("never claims a confirmation for an Unverified field", () => {
    const s = whyThisQuestion("Accessible route", { lastConfirmedAt: null, observationCount: 2 }, false, now);
    expect(s).toBe("No Player has confirmed accessible route here recently.");
    expect(s).not.toContain("last confirmed");
  });

  it("handles a field with no report at all", () => {
    expect(whyThisQuestion("Lighting", { lastConfirmedAt: null, observationCount: 0 }, false, now)).toBe("No one has reported lighting here yet.");
  });

  it("mentions the Accessibility profile when the field is a need", () => {
    expect(whyThisQuestion("Lighting", { lastConfirmedAt: null, observationCount: 0 }, true, now)).toMatch(/It is in your Accessibility profile\.$/);
  });
});
