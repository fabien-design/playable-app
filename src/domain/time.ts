// Dates and "today" are always computed in America/New_York, whatever the phone's timezone.

export const TIME_ZONE = "America/New_York";

export type NYParts = {
  year: number;
  month: number; // 1..12
  day: number;
  hour: number; // 0..23
  minute: number;
  second: number;
  weekday: number; // 0 = Sunday … 6 = Saturday
};

export type NYDate = { year: number; month: number; day: number };

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAY_MS = 86_400_000;

const formatter = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
  weekday: "short",
  hourCycle: "h23",
});

/** Wall-clock parts of an instant in New York. */
export function nyParts(date: Date): NYParts {
  const get = (type: Intl.DateTimeFormatPartTypes) => formatter.formatToParts(date).find((p) => p.type === type)?.value ?? "";
  const hour = Number(get("hour")) % 24; // some engines print "24" at midnight
  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    hour,
    minute: Number(get("minute")),
    second: Number(get("second")),
    weekday: WEEKDAYS.indexOf(get("weekday")),
  };
}

/** Offset of New York from UTC at this instant, in minutes (-300 in winter, -240 in summer). */
function offsetMinutes(utcMs: number): number {
  const p = nyParts(new Date(utcMs));
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - utcMs) / 60_000);
}

/** The instant of a New York wall time. Days past the month end roll over (Date.UTC semantics). */
export function nyToUtc(year: number, month: number, day: number, hour = 0, minute = 0): Date {
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  const first = offsetMinutes(guess);
  let t = guess - first * 60_000;
  const second = offsetMinutes(t);
  if (second !== first) t = guess - second * 60_000;
  return new Date(t);
}

/** The New York calendar date `days` after the New York date of `from`. */
export function addDaysNY(from: Date, days: number): NYDate {
  const p = nyParts(from);
  const d = new Date(Date.UTC(p.year, p.month - 1, p.day + days));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

/** Whole days elapsed from `earlier` to `later` (floored). */
export function daysBetween(earlier: Date, later: Date): number {
  return Math.floor((later.getTime() - earlier.getTime()) / DAY_MS);
}

export function daysAgo(now: Date, days: number): Date {
  return new Date(now.getTime() - days * DAY_MS);
}
