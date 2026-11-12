import { computeStatus } from "../confidence";
import { hoursMayBeWrong } from "../venueText";
import { correctionObservations, latestOutdated, outdatedLabel, validateCorrection } from "../corrections";

const NOW = new Date("2026-11-10T14:00:00Z");
const ago = (d: number) => new Date(NOW.getTime() - d * 86_400_000).toISOString();

describe("Correction → observations (docs/DATA.md)", () => {
  it("accessibility adds the proposed value for that pictogram", () => {
    expect(correctionObservations({ kind: "accessibility", field: "lighting", proposedValue: "no" })).toEqual([{ field: "lighting", value: "no" }]);
  });

  it("hours and outdated add hours = no", () => {
    expect(correctionObservations({ kind: "hours" })).toEqual([{ field: "hours", value: "no" }]);
    expect(correctionObservations({ kind: "outdated" })).toEqual([{ field: "hours", value: "no" }]);
  });

  it("validates the input", () => {
    expect(validateCorrection({ kind: "accessibility" })).toEqual(["Pick the accessibility item that is wrong.", "Pick the right state."]);
    expect(validateCorrection({ kind: "accessibility", field: "lighting", proposedValue: "partial" })).toEqual([]);
    expect(validateCorrection({ kind: "hours", note: "x".repeat(301) })).toEqual(["Keep the note under 300 characters."]);
    expect(validateCorrection({ kind: "outdated" })).toEqual([]);
  });
});

describe("Reported out of date", () => {
  it("shows the latest recent outdated report", () => {
    const list = [
      { kind: "outdated" as const, createdAt: ago(10) },
      { kind: "hours" as const, createdAt: ago(1) },
      { kind: "outdated" as const, createdAt: ago(2) },
    ];
    expect(latestOutdated(list, NOW)).toEqual({ daysAgo: 2 });
    expect(latestOutdated([{ kind: "outdated" as const, createdAt: ago(120) }], NOW)).toBeNull();
    expect(outdatedLabel(2)).toBe("Reported out of date by a player · 2 days ago");
    expect(outdatedLabel(0)).toBe("Reported out of date by a player · today");
  });
});

describe("Wrong hours lowers the hours' accuracy", () => {
  it("turns confirmed-looking estimated hours into 'may be wrong'", () => {
    const est = [
      { field: "hours" as const, value: "yes" as const, source: "osm" as const, observedAt: ago(10) },
      { field: "hours" as const, value: "yes" as const, source: "city" as const, observedAt: ago(20) },
    ];
    const before = computeStatus(est, NOW);
    expect(hoursMayBeWrong(before)).toBe(false);
    const after = computeStatus([...est, { field: "hours" as const, value: "no" as const, source: "correction" as const, observedAt: NOW.toISOString() }], NOW);
    expect(after.confidence).toBeLessThan(before.confidence);
    expect(hoursMayBeWrong(after)).toBe(true);
  });
});
