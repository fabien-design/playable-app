// Opening hours: the common OpenStreetMap subset (docs/DATA.md, "Opening hours").
// Always evaluated in America/New_York.
import { nyParts } from "./time";

/** Open intervals in minutes since midnight, [start, end), end ≤ 1440. */
type Interval = [number, number];

export type Schedule =
  | { kind: "always" }
  | { kind: "weekly"; days: Interval[][] } // index 0 = Sunday … 6 = Saturday
  | { kind: "unknown" };

const DAY_CODES = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const SUNRISE = 6 * 60;
const SUNSET = 20 * 60;
const UNKNOWN: Schedule = { kind: "unknown" };

function parseTime(t: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(t);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 24 || min > 59 || (h === 24 && min > 0)) return null;
  return h * 60 + min;
}

/** "Mo-Fr", "Sa,Su", "Mo-We,Fr" → weekday indexes. Null if invalid. */
function parseDays(spec: string): number[] | null {
  const days: number[] = [];
  for (const part of spec.split(",")) {
    const [a, b] = part.split("-");
    const from = DAY_CODES.indexOf(a);
    const to = b === undefined ? from : DAY_CODES.indexOf(b);
    if (from < 0 || to < 0) return null;
    // OSM weeks run Monday→Sunday, so "Fr-Mo" wraps.
    for (let d = from; ; d = (d + 1) % 7) {
      days.push(d);
      if (d === to) break;
    }
  }
  return days;
}

/** "06:00-22:00,23:00-23:30" or "sunrise-sunset" → ranges (end may be before start: over midnight). */
function parseRanges(spec: string): [number, number][] | null {
  const ranges: [number, number][] = [];
  for (const part of spec.split(",")) {
    if (part === "sunrise-sunset") {
      ranges.push([SUNRISE, SUNSET]);
      continue;
    }
    const [a, b] = part.split("-");
    const start = a === undefined ? null : parseTime(a);
    const end = b === undefined ? null : parseTime(b);
    if (start === null || end === null || start === end) return null;
    ranges.push([start, end]);
  }
  return ranges;
}

export function parseHours(text: string | null | undefined): Schedule {
  const src = (text ?? "").trim();
  if (!src) return UNKNOWN;
  if (src === "24/7") return { kind: "always" };

  const days: Interval[][] = Array.from({ length: 7 }, () => []);
  for (const raw of src.split(";")) {
    const rule = raw.trim();
    if (!rule) continue;
    const tokens = rule.split(/\s+/);
    let daySet = [0, 1, 2, 3, 4, 5, 6];
    let timeSpec: string;
    if (tokens.length === 1) {
      timeSpec = tokens[0];
    } else if (tokens.length === 2) {
      const parsed = parseDays(tokens[0]);
      if (!parsed) return UNKNOWN;
      daySet = parsed;
      timeSpec = tokens[1];
    } else {
      return UNKNOWN;
    }

    // A later rule replaces earlier ones for its days (OSM semantics).
    if (timeSpec === "off" || timeSpec === "closed") {
      for (const d of daySet) days[d] = [];
      continue;
    }
    const ranges = parseRanges(timeSpec);
    if (!ranges) return UNKNOWN;
    for (const d of daySet) days[d] = [];
    for (const d of daySet) {
      for (const [start, end] of ranges) {
        if (end > start) days[d].push([start, end]);
        else {
          days[d].push([start, 24 * 60]);
          days[(d + 1) % 7].push([0, end]);
        }
      }
    }
  }
  for (const list of days) list.sort((a, b) => a[0] - b[0]);
  return { kind: "weekly", days };
}

function nowParts(date: Date) {
  const p = nyParts(date);
  return { weekday: p.weekday, minute: p.hour * 60 + p.minute };
}

/** The interval containing `minute` on that weekday, merging an interval that continues past midnight. */
function intervalAt(s: Extract<Schedule, { kind: "weekly" }>, weekday: number, minute: number): Interval | null {
  return s.days[weekday].find(([a, b]) => minute >= a && minute < b) ?? null;
}

/** true / false, or null when the hours are unknown. */
export function isOpenAt(s: Schedule, date: Date): boolean | null {
  if (s.kind === "unknown") return null;
  if (s.kind === "always") return true;
  const { weekday, minute } = nowParts(date);
  return intervalAt(s, weekday, minute) !== null;
}

/** Minute of the day (New York) the current opening ends, or null if closed, unknown or 24/7. */
export function closesAt(s: Schedule, date: Date): number | null {
  if (s.kind !== "weekly") return null;
  const { weekday, minute } = nowParts(date);
  const current = intervalAt(s, weekday, minute);
  if (!current) return null;
  let end = current[1];
  // Chain into tomorrow's 00:00 interval for "till 2 AM" past midnight.
  if (end === 24 * 60) {
    const next = s.days[(weekday + 1) % 7].find(([a]) => a === 0);
    if (next) end = next[1];
  }
  return end;
}

/** Is the Venue open at `time` ("HH:MM", 24 h) on the New York day of `date`? Null if unknown. */
export function isOpenAfter(s: Schedule, date: Date, time: string): boolean | null {
  if (s.kind === "unknown") return null;
  if (s.kind === "always") return true;
  const minute = parseTime(time);
  if (minute === null) return null;
  return intervalAt(s, nowParts(date).weekday, minute) !== null;
}

/** 12-hour clock: "6 AM", "6:30 PM", "12 PM". */
export function formatTime(minuteOfDay: number): string {
  const m = ((minuteOfDay % 1440) + 1440) % 1440;
  const h24 = Math.floor(m / 60);
  const min = m % 60;
  const suffix = h24 < 12 ? "AM" : "PM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return min === 0 ? `${h12} ${suffix}` : `${h12}:${String(min).padStart(2, "0")} ${suffix}`;
}

/** Next opening after now, within a week: { daysAhead, minute }. */
function nextOpening(s: Extract<Schedule, { kind: "weekly" }>, date: Date) {
  const { weekday, minute } = nowParts(date);
  for (let ahead = 0; ahead < 8; ahead++) {
    const wd = (weekday + ahead) % 7;
    const previousRunsToMidnight = s.days[(wd + 6) % 7].some(([, b]) => b === 24 * 60);
    for (const [start] of s.days[wd]) {
      if (ahead === 0 && start <= minute) continue;
      // A 00:00 start that continues yesterday's evening is not a new opening.
      if (start === 0 && previousRunsToMidnight) continue;
      return { daysAhead: ahead, minute: start };
    }
  }
  return null;
}

export type OpenStatus = { open: boolean | null; label: string };

/** "Open · till 10 PM", "Closed · opens 6 AM", "Open 24/7" or "Hours unknown". */
export function openStatus(s: Schedule, date: Date): OpenStatus {
  if (s.kind === "unknown") return { open: null, label: "Hours unknown" };
  if (s.kind === "always") return { open: true, label: "Open 24/7" };
  const end = closesAt(s, date);
  if (end !== null) return { open: true, label: `Open · till ${formatTime(end)}` };
  const next = nextOpening(s, date);
  if (!next) return { open: false, label: "Closed" };
  const day = next.daysAhead === 0 ? "" : `${DAY_NAMES[(nowParts(date).weekday + next.daysAhead) % 7]} `;
  return { open: false, label: `Closed · opens ${day}${formatTime(next.minute)}` };
}

/** Facts row: today's hours in New York, "6 AM – 10 PM". */
export function hoursToday(s: Schedule, date: Date): string {
  if (s.kind === "unknown") return "Hours unknown";
  if (s.kind === "always") return "Open 24/7";
  const today = s.days[nowParts(date).weekday];
  if (today.length === 0) return "Closed today";
  return today.map(([a, b]) => `${formatTime(a)} – ${formatTime(b)}`).join(", ");
}
