import { SOURCE_WEIGHT, computeStatus, meetsNeeds, venueConfidenceSummary, type ObservationInput } from "../confidence";
import { statusSourceText } from "../venueText";

const now = new Date("2026-11-10T14:00:00Z");
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000).toISOString();

// Cast: "ai" and sourceName are new and not yet in the types.
const obs = (o: Record<string, unknown>) => o as unknown as ObservationInput;
const ai = (days: number, extra: Record<string, unknown> = {}) =>
  obs({ field: "path", value: "yes", source: "ai", observedAt: daysAgo(days), ...extra });

describe("ai observation source", () => {
  it("has weight 0.8", () => {
    expect((SOURCE_WEIGHT as Record<string, number>).ai === 0.8).toBe(true);
  });

  it("a single fresh ai yes is estimated yes, not verified, with source text", () => {
    const s = computeStatus([ai(0, { sourceName: "boston.gov" })], now);
    expect(s.state === "yes" && s.estimated && !s.verified).toBe(true);
    expect(statusSourceText(s, now) === "Estimated by AI from boston.gov").toBe(true);
  });

  it("a single ai yes observed 60 days ago is unverified (decay)", () => {
    const s = computeStatus([ai(60)], now);
    expect(s.state === "unverified").toBe(true);
  });

  it("two recent ai yes give estimated yes, never verified, top source ai", () => {
    const s = computeStatus([ai(1), ai(2)], now);
    expect(s.state === "yes" && !s.verified && s.estimated && s.topSource === ("ai" as unknown)).toBe(true);
  });

  it("ai-only yes on path, entrance, surface does not meet needs", () => {
    const list = (["path", "entrance", "surface"] as const).flatMap((f) => [
      ai(1, { field: f }),
      ai(2, { field: f }),
    ]);
    const summary = venueConfidenceSummary(list, now);
    const aiWorked = summary.pictograms.path.topSource === ("ai" as unknown);
    expect(aiWorked && !meetsNeeds(summary.pictograms, ["path", "entrance", "surface"])).toBe(true);
  });

  it("topSourceName is the sourceName of the ai observations", () => {
    const s = computeStatus([ai(1, { sourceName: "boston.gov" }), ai(2, { sourceName: "boston.gov" })], now);
    expect((s as unknown as { topSourceName: string | null }).topSourceName === "boston.gov").toBe(true);
  });

  it("topSourceName is null without a sourceName", () => {
    const s = computeStatus([ai(1), ai(2)], now);
    const name = (s as unknown as { topSourceName?: string | null }).topSourceName;
    expect(s.topSource === ("ai" as unknown) && name === null).toBe(true);
  });

  it("statusSourceText names the AI source", () => {
    const s = computeStatus([ai(1, { sourceName: "boston.gov" }), ai(2, { sourceName: "boston.gov" })], now);
    expect(statusSourceText(s, now) === "Estimated by AI from boston.gov").toBe(true);
  });

  it("statusSourceText without a source name", () => {
    const s = computeStatus([ai(1), ai(2)], now);
    expect(statusSourceText(s, now) === "Estimated by AI").toBe(true);
  });

  it("a recent player yes plus ai yes is verified", () => {
    const s = computeStatus(
      [obs({ field: "path", value: "yes", source: "player", playerId: "p1", observedAt: daysAgo(1) }), ai(1)],
      now,
    );
    expect(s.state === "yes" && s.verified).toBe(true);
  });

  it("osm-only yes still reads Estimated from OpenStreetMap", () => {
    const s = computeStatus(
      [obs({ field: "path", value: "yes", source: "osm", observedAt: daysAgo(1) }), obs({ field: "path", value: "yes", source: "osm", observedAt: daysAgo(2) })],
      now,
    );
    expect(statusSourceText(s, now) === "Estimated from OpenStreetMap").toBe(true);
  });
});
