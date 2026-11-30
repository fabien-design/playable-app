// Premium group tools: weekly series and invite text. Pure, New York time.
import { dayTimeLabel } from "./groups";
import { nyParts, nyToUtc } from "./time";

/** `count` (2..4) sessions a week apart at the same New York wall-clock time (DST-safe). */
export function weeklySeries(startsAtIso: string, count: number): string[] {
  if (!Number.isInteger(count) || count < 2 || count > 4) throw new RangeError("count must be 2 to 4");
  const p = nyParts(new Date(startsAtIso));
  return Array.from({ length: count }, (_, i) =>
    i === 0 ? startsAtIso : nyToUtc(p.year, p.month, p.day + 7 * i, p.hour, p.minute).toISOString(),
  );
}

/** One-line invite: title, Venue, New York day and 12-hour time. No personal data. */
export function inviteText(g: { title: string; venueName: string; startsAt: string }): string {
  // A "now" far in the past forces the full "Tue, Nov 10" date form.
  return `${g.title} at ${g.venueName}, ${dayTimeLabel(g.startsAt, new Date(0))}. Find it on Sport Near Me.`;
}
