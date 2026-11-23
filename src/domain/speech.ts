// Spoken summary of a Venue's accessibility, for screen readers and text-to-speech.
// Pure function: no React, no DB. An Unverified pictogram is never spoken as "yes".
import { PICTOGRAM_KEYS, PICTOGRAMS, type PictogramKey, type PictogramState } from "./catalog";

export type SpeechInput = {
  name: string;
  pictograms: Record<PictogramKey, { state: PictogramState; estimated: boolean }>;
  lastConfirmedDaysAgo: number | null;
};

function spoken(state: PictogramState, estimated: boolean): string {
  switch (state) {
    case "yes":
      return estimated ? "yes, estimated, not confirmed recently" : "yes";
    case "partial":
      return "partly";
    case "no":
      return "no";
    default:
      return "not verified";
  }
}

export function venueSpeechText(input: SpeechInput): string {
  let text = `${input.name}. Accessibility.`;
  for (const key of PICTOGRAM_KEYS) {
    const label = PICTOGRAMS.find((p) => p.key === key)?.label ?? key;
    const cell = input.pictograms[key];
    text += ` ${label}: ${spoken(cell.state, cell.estimated)}.`;
  }
  const d = input.lastConfirmedDaysAgo;
  if (d === null) text += " No Player has confirmed this Venue recently.";
  else if (d === 0) text += " Last confirmed by a Player today.";
  else if (d === 1) text += " Last confirmed by a Player 1 day ago.";
  else text += ` Last confirmed by a Player ${d} days ago.`;
  return text;
}
