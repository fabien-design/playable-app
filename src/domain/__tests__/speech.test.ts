import { PICTOGRAMS, PICTOGRAM_KEYS } from "../catalog";
import type { PictogramKey, PictogramState } from "../catalog";
import { venueSpeechText } from "../speech";
import type { SpeechInput } from "../speech";

type Cell = { state: PictogramState; estimated: boolean };

function labelOf(key: PictogramKey): string {
  const p = PICTOGRAMS.find((x) => x.key === key);
  if (!p) throw new Error(`no pictogram ${key}`);
  return p.label;
}

function build(
  cell: Cell,
  overrides: Partial<Record<PictogramKey, Cell>> = {},
  extra: Partial<SpeechInput> = {},
): SpeechInput {
  const pictograms = {} as Record<PictogramKey, Cell>;
  for (const k of PICTOGRAM_KEYS) pictograms[k] = overrides[k] ?? cell;
  return { name: "Riverside Court", pictograms, lastConfirmedDaysAgo: null, ...extra };
}

const first = PICTOGRAM_KEYS[0];

describe("venueSpeechText", () => {
  it("starts with the Venue name followed by a period", () => {
    expect(venueSpeechText(build({ state: "no", estimated: false })).startsWith("Riverside Court.")).toBe(true);
  });

  it("follows the name with the Accessibility sentence", () => {
    expect(venueSpeechText(build({ state: "no", estimated: false })).startsWith("Riverside Court. Accessibility.")).toBe(true);
  });

  it("says a verified yes as plain yes", () => {
    const t = venueSpeechText(build({ state: "no", estimated: false }, { [first]: { state: "yes", estimated: false } }));
    expect(t.includes(` ${labelOf(first)}: yes.`)).toBe(true);
  });

  it("says an estimated yes as estimated, not confirmed recently", () => {
    const t = venueSpeechText(build({ state: "no", estimated: false }, { [first]: { state: "yes", estimated: true } }));
    expect(t.includes(` ${labelOf(first)}: yes, estimated, not confirmed recently.`)).toBe(true);
  });

  it("says partial as partly", () => {
    const t = venueSpeechText(build({ state: "partial", estimated: false }));
    expect(t.includes(` ${labelOf(first)}: partly.`)).toBe(true);
  });

  it("says no as no", () => {
    const t = venueSpeechText(build({ state: "no", estimated: false }));
    expect(t.includes(` ${labelOf(first)}: no.`)).toBe(true);
  });

  it("says unverified as not verified", () => {
    const t = venueSpeechText(build({ state: "unverified", estimated: false }));
    expect(t.includes(` ${labelOf(first)}: not verified.`)).toBe(true);
  });

  it("never speaks an unverified pictogram as yes", () => {
    const t = venueSpeechText(build({ state: "unverified", estimated: false }));
    expect(t.includes(": yes")).toBe(false);
  });

  it("never speaks an unverified pictogram as yes even if flagged estimated", () => {
    const t = venueSpeechText(build({ state: "unverified", estimated: true }));
    expect(t.includes(": yes")).toBe(false);
  });

  it("includes estimated for every estimated yes", () => {
    const t = venueSpeechText(build({ state: "yes", estimated: true }));
    expect(t.split("yes, estimated, not confirmed recently").length - 1).toBe(PICTOGRAM_KEYS.length);
  });

  it("never says a plain yes when every yes is estimated", () => {
    const t = venueSpeechText(build({ state: "yes", estimated: true }));
    expect(/: yes\./.test(t)).toBe(false);
  });

  it("lists pictograms in PICTOGRAM_KEYS order", () => {
    const t = venueSpeechText(build({ state: "no", estimated: false }));
    const idx = PICTOGRAM_KEYS.map((k) => t.indexOf(` ${labelOf(k)}: `));
    expect(idx.every((i) => i >= 0)).toBe(true);
    expect(idx.every((v, i) => i === 0 || v > idx[i - 1])).toBe(true);
  });

  it("ends with the no-confirmation sentence when null", () => {
    const t = venueSpeechText(build({ state: "no", estimated: false }, {}, { lastConfirmedDaysAgo: null }));
    expect(t.endsWith(" No Player has confirmed this Venue recently.")).toBe(true);
  });

  it("ends with today when 0 days", () => {
    const t = venueSpeechText(build({ state: "no", estimated: false }, {}, { lastConfirmedDaysAgo: 0 }));
    expect(t.endsWith(" Last confirmed by a Player today.")).toBe(true);
  });

  it("ends with singular day when 1 day", () => {
    const t = venueSpeechText(build({ state: "no", estimated: false }, {}, { lastConfirmedDaysAgo: 1 }));
    expect(t.endsWith(" Last confirmed by a Player 1 day ago.")).toBe(true);
  });

  it("ends with plural days when 12 days", () => {
    const t = venueSpeechText(build({ state: "no", estimated: false }, {}, { lastConfirmedDaysAgo: 12 }));
    expect(t.endsWith(" Last confirmed by a Player 12 days ago.")).toBe(true);
  });
});
