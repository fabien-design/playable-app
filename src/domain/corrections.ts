// Corrections ("Report a problem"): what each one adds to the observations (docs/DATA.md). Pure. No Points.
import type { FieldKey, ObservationValue, PictogramKey } from "./catalog";

export type CorrectionKind = "hours" | "accessibility" | "outdated";
export type CorrectionInput = { kind: CorrectionKind; field?: PictogramKey; proposedValue?: ObservationValue; note?: string };

export const NOTE_MAX = 300;
/** An "outdated" report shows on the Venue sheet for this long. */
export const OUTDATED_SHOWN_DAYS = 90;

export function validateCorrection(c: CorrectionInput): string[] {
  const errors: string[] = [];
  if (c.kind === "accessibility") {
    if (!c.field) errors.push("Pick the accessibility item that is wrong.");
    if (!c.proposedValue) errors.push("Pick the right state.");
  }
  if (c.note && c.note.length > NOTE_MAX) errors.push("Keep the note under 300 characters.");
  return errors;
}

/** The `correction` observations a Correction adds; they lower that fact's Confidence. */
export function correctionObservations(c: CorrectionInput): { field: FieldKey; value: ObservationValue }[] {
  if (c.kind === "accessibility") return c.field && c.proposedValue ? [{ field: c.field, value: c.proposedValue }] : [];
  // Wrong hours, or the Venue is out of date / closed / gone: the shown hours can't be trusted.
  return [{ field: "hours", value: "no" }];
}

/** The most recent "outdated" report within 90 days, if any. */
export function latestOutdated(list: readonly { kind: CorrectionKind; createdAt: string }[], now: Date): { daysAgo: number } | null {
  const days = list
    .filter((c) => c.kind === "outdated")
    .map((c) => Math.floor((now.getTime() - new Date(c.createdAt).getTime()) / 86_400_000))
    .filter((d) => d <= OUTDATED_SHOWN_DAYS)
    .sort((a, b) => a - b);
  return days.length ? { daysAgo: Math.max(0, days[0]) } : null;
}

export function outdatedLabel(daysAgo: number): string {
  const when = daysAgo <= 0 ? "today" : daysAgo === 1 ? "yesterday" : `${daysAgo} days ago`;
  return `Reported out of date by a player · ${when}`;
}
