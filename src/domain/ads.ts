// Simulated ads (feedback round 1): one full-screen ad at launch, another after every 10 counted taps,
// and banner blocks in the menus. Premium Players see none. Ads are always labeled "Ad" (ADR-0018).
// Pure TypeScript: no React, no DB. See ADR-0026.

export const TAPS_PER_AD = 10;

/** Screens whose taps don't count: the Waze-style Check-in questions, and the ad / Premium screens themselves. */
const NOT_COUNTED = [/^\/checkin(\/|$)/, /^\/premium$/];

export function countsTaps(pathname: string): boolean {
  return !NOT_COUNTED.some((re) => re.test(pathname));
}

export type AdCounter = { taps: number };
export const START_COUNTER: AdCounter = { taps: 0 };

/** One tap on `pathname`. Returns the next counter and whether to show an interstitial now. */
export function onTap(c: AdCounter, pathname: string, opts: { isPremium: boolean; adOpen: boolean }): { counter: AdCounter; showAd: boolean } {
  if (opts.isPremium || opts.adOpen || !countsTaps(pathname)) return { counter: c, showAd: false };
  const taps = c.taps + 1;
  if (taps >= TAPS_PER_AD) return { counter: { taps: 0 }, showAd: true };
  return { counter: { taps }, showAd: false };
}

/** A press, not a scroll: the finger moved less than this (pt). */
export const TAP_SLOP = 10;
export function isTap(start: { x: number; y: number }, end: { x: number; y: number }): boolean {
  return Math.abs(end.x - start.x) <= TAP_SLOP && Math.abs(end.y - start.y) <= TAP_SLOP;
}

export type AdCreative = { id: string; sponsor: string; headline: string; body: string; cta: string; icon: string; color: string };

/** Fictional sponsors only (CLAUDE.md: never invent real organizations as partners). */
export const AD_CREATIVES: readonly AdCreative[] = [
  { id: "ad_kicks", sponsor: "Courtside Kicks (example)", headline: "New season sneakers", body: "Grip that lasts on every court. 15% off this week.", cta: "Shop now", icon: "shoe-sneaker", color: "#D37325" },
  { id: "ad_hydra", sponsor: "Harbor Hydration (example)", headline: "Stay cool between games", body: "Electrolyte drinks made in New England.", cta: "Learn more", icon: "bottle-soda-outline", color: "#1E5C8D" },
  { id: "ad_physio", sponsor: "Back Bay Physio (example)", headline: "Sore after the game?", body: "Sports physiotherapy, adaptive athletes welcome.", cta: "Book a visit", icon: "human-handsup", color: "#2F7A4D" },
  { id: "ad_gear", sponsor: "Fieldline Equipment (example)", headline: "Balls, nets, cones", body: "Everything for your pickup game, delivered tomorrow.", cta: "See deals", icon: "soccer", color: "#0B2A45" },
];

/** Rotates through the creatives: the n-th ad shown. */
export function pickCreative(n: number, list: readonly AdCreative[] = AD_CREATIVES): AdCreative {
  return list[((n % list.length) + list.length) % list.length];
}
