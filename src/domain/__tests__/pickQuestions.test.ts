import { PICTOGRAM_KEYS, type FieldKey } from "../catalog";
import { computeStatus, pickQuestions, venueConfidenceSummary, type ObservationInput } from "../confidence";
import { nyToUtc } from "../time";

const MORNING = nyToUtc(2026, 11, 10, 9, 0);
const EVENING = nyToUtc(2026, 11, 10, 19, 0);
const ago = (now: Date, d: number) => new Date(now.getTime() - d * 86_400_000).toISOString();

/** Every field confirmed (high confidence) except the ones listed, which have no evidence. */
function summary(now: Date, unknown: FieldKey[]) {
  const obs: ObservationInput[] = [];
  for (const field of [...PICTOGRAM_KEYS, "hours" as const]) {
    if (unknown.includes(field)) continue;
    [1, 2, 3, 4].forEach((d, i) => obs.push({ field, value: "yes", source: "player", playerId: `p${i}`, observedAt: ago(now, d) }));
  }
  return venueConfidenceSummary(obs, now);
}

describe("pickQuestions", () => {
  it("asks at most 3 questions about the least certain, most judgeable facts", () => {
    const q = pickQuestions(summary(MORNING, ["surface", "seating", "sensory", "parking"]), [], MORNING);
    expect(q).toHaveLength(3);
    expect(q).toEqual(["surface", "seating", "sensory"]); // judgeability 1.0 beats parking 0.9
  });

  it("puts lighting first in the evening", () => {
    const s = summary(EVENING, ["lighting", "surface", "seating"]);
    expect(pickQuestions(s, [], EVENING)[0]).toBe("lighting");
    expect(pickQuestions(summary(MORNING, ["lighting", "surface", "seating"]), [], MORNING)[0]).toBe("surface");
  });

  it("rarely asks low-judgeability facts like deaf aids", () => {
    const q = pickQuestions(summary(MORNING, ["deaf_hoh", "low_vision", "toilets", "changing_rooms", "parking"]), [], MORNING);
    expect(q).not.toContain("deaf_hoh");
    expect(q).not.toContain("low_vision");
  });

  it("boosts the Player's Accessibility profile", () => {
    // Restroom 0.8² = 0.64 < parking 0.9² = 0.81; ×1.5 for the profile = 0.96 beats parking.
    const s = summary(MORNING, ["toilets", "parking", "surface", "seating"]);
    expect(pickQuestions(s, [], MORNING)).toEqual(["surface", "seating", "parking"]);
    expect(pickQuestions(s, ["toilets"], MORNING)).toEqual(["surface", "seating", "toilets"]);
  });

  it("can ask about the hours", () => {
    expect(pickQuestions(summary(MORNING, ["hours"]), [], MORNING)[0]).toBe("hours");
  });
});

describe("one answer vs two agreeing Players", () => {
  it("doesn't turn a contested fact Yes alone, two agreeing Players do", () => {
    const now = MORNING;
    const contested: ObservationInput[] = [{ field: "lighting", value: "no", source: "player", playerId: "old", observedAt: ago(now, 10) }];
    const one = [...contested, { field: "lighting" as const, value: "yes" as const, source: "player" as const, playerId: "alex", observedAt: now.toISOString() }];
    expect(computeStatus(one, now).state).toBe("unverified");
    const two = [...one, { field: "lighting" as const, value: "yes" as const, source: "player" as const, playerId: "maya", observedAt: now.toISOString() }];
    expect(computeStatus(two, now)).toMatchObject({ state: "yes", verified: true });
  });
});
