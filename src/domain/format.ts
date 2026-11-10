// Small display helpers shared by components. Pure functions, US English copy.

import { PICTOGRAM_STATE_LABELS, type PictogramState } from "./catalog";

/** "Confirmed 3 days ago by 4 players", or "Not confirmed yet". */
export function confirmationText(daysAgo: number | null, playerCount: number): string {
  if (daysAgo === null || playerCount <= 0) return "Not confirmed yet";
  const when = daysAgo <= 0 ? "today" : daysAgo === 1 ? "yesterday" : `${daysAgo} days ago`;
  const who = `${playerCount} ${playerCount === 1 ? "player" : "players"}`;
  return `Confirmed ${when} by ${who}`;
}

/** Text label of a Pictogram state. A Yes no Player confirmed recently is "Yes (estimated)". */
export function pictogramStateText(state: PictogramState, opts: { estimated?: boolean } = {}): string {
  if (state === "yes" && opts.estimated) return "Yes (estimated)";
  return PICTOGRAM_STATE_LABELS[state];
}

/** What screen readers say for a Pictogram state: Unverified is read "Not verified". */
export function pictogramStateSpoken(state: PictogramState, opts: { estimated?: boolean } = {}): string {
  return state === "unverified" ? "Not verified" : pictogramStateText(state, opts);
}
