import { PICTOGRAM_KEYS, type FieldKey } from "../catalog";
import { pickQuestions, venueConfidenceSummary, type ObservationInput } from "../confidence";
import { fieldFitsVenue } from "../questionFit";
import { nyToUtc } from "../time";

const NOW = nyToUtc(2026, 11, 10, 9, 0);
const ago = (d: number) => new Date(NOW.getTime() - d * 86_400_000).toISOString();

function summary(unknown: FieldKey[]) {
  const obs: ObservationInput[] = [];
  for (const field of [...PICTOGRAM_KEYS, "hours" as const]) {
    if (unknown.includes(field)) continue;
    [1, 2, 3, 4].forEach((d, i) => obs.push({ field, value: "yes", source: "player", playerId: `p${i}`, observedAt: ago(d) }));
  }
  return venueConfidenceSummary(obs, NOW);
}

describe("fieldFitsVenue", () => {
  it("rejects surface when every sport is swimming or fitness", () => {
    expect(fieldFitsVenue("surface", { sports: ["swimming"], indoor: true })).toBe(false);
    expect(fieldFitsVenue("surface", { sports: ["swimming", "fitness"], indoor: true })).toBe(false);
  });
  it("keeps surface when some sport has a playing surface", () => {
    expect(fieldFitsVenue("surface", { sports: ["basketball"], indoor: false })).toBe(true);
    expect(fieldFitsVenue("surface", { sports: ["swimming", "basketball"], indoor: false })).toBe(true);
    expect(fieldFitsVenue("surface", { sports: ["running"], indoor: false })).toBe(true);
  });
  it("rejects lighting indoors only", () => {
    expect(fieldFitsVenue("lighting", { sports: ["basketball"], indoor: true })).toBe(false);
    expect(fieldFitsVenue("lighting", { sports: ["basketball"], indoor: false })).toBe(true);
  });
  it("always accepts other fields", () => {
    for (const f of ["entrance", "toilets", "hours"] as FieldKey[]) {
      expect(fieldFitsVenue(f, { sports: ["swimming"], indoor: true })).toBe(true);
    }
  });
});

describe("pickQuestions with a venue", () => {
  const s = summary(["surface", "lighting", "seating"]);
  it("drops surface and lighting for an indoor pool", () => {
    const q = pickQuestions(s, [], NOW, 3, { sports: ["swimming"], indoor: true });
    expect(q).not.toContain("surface");
    expect(q).not.toContain("lighting");
    expect(q.length).toBeLessThanOrEqual(3);
  });
  it("keeps surface without a venue or for an outdoor court", () => {
    expect(pickQuestions(s, [], NOW)).toContain("surface");
    const q = pickQuestions(s, [], NOW, 3, { sports: ["basketball"], indoor: false });
    expect(q).toContain("surface");
    expect(q.length).toBeLessThanOrEqual(3);
  });
});
