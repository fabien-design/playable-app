import { AD_CREATIVES, countsTaps, isTap, onTap, pickCreative, START_COUNTER, TAPS_PER_AD } from "../ads";

const free = { isPremium: false, adOpen: false };

describe("countsTaps", () => {
  it("counts the tabs and the Venue sheet", () => {
    expect(countsTaps("/")).toBe(true);
    expect(countsTaps("/groups")).toBe(true);
    expect(countsTaps("/venue/abc")).toBe(true);
  });
  it("doesn't count the Waze-style Check-in questions nor Premium", () => {
    expect(countsTaps("/checkin/abc")).toBe(false);
    expect(countsTaps("/premium")).toBe(false);
  });
});

describe("onTap", () => {
  it("shows an ad on the 10th counted tap, then starts again", () => {
    let c = START_COUNTER;
    const shown: number[] = [];
    for (let i = 1; i <= 2 * TAPS_PER_AD; i++) {
      const r = onTap(c, "/", free);
      c = r.counter;
      if (r.showAd) shown.push(i);
    }
    expect(shown).toEqual([10, 20]);
  });
  it("taps in the Check-in form are not counted", () => {
    let c = { taps: 9 };
    const r = onTap(c, "/checkin/v1", free);
    expect(r).toEqual({ counter: { taps: 9 }, showAd: false });
    c = r.counter;
    expect(onTap(c, "/", free).showAd).toBe(true);
  });
  it("Premium: never", () => {
    expect(onTap({ taps: 9 }, "/", { isPremium: true, adOpen: false })).toEqual({ counter: { taps: 9 }, showAd: false });
  });
  it("taps on an open ad are not counted", () => {
    expect(onTap({ taps: 9 }, "/", { isPremium: false, adOpen: true }).showAd).toBe(false);
  });
});

describe("isTap", () => {
  it("a small move is a tap, a scroll isn't", () => {
    expect(isTap({ x: 0, y: 0 }, { x: 5, y: -6 })).toBe(true);
    expect(isTap({ x: 0, y: 0 }, { x: 0, y: 40 })).toBe(false);
  });
});

describe("creatives", () => {
  it("are all labeled as examples (fictional)", () => {
    expect(AD_CREATIVES.every((a) => a.sponsor.endsWith("(example)"))).toBe(true);
  });
  it("rotate", () => {
    expect(pickCreative(0).id).toBe(AD_CREATIVES[0].id);
    expect(pickCreative(AD_CREATIVES.length).id).toBe(AD_CREATIVES[0].id);
    expect(pickCreative(1).id).toBe(AD_CREATIVES[1].id);
  });
});
