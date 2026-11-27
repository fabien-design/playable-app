// Group rules: Going, Waitlist, Start a group, tabs and labels. Pure, Boston time.
import type { SportKey } from "./catalog";
import { addDaysNY, nyParts } from "./time";

export type MemberStatus = "going" | "waitlist";
export type GroupLevel = "all" | "beginner" | "level1" | "level2" | "level3";
export type MemberLite = { id: string; playerId: string; status: MemberStatus; joinedAt: string };
export type GroupLite = {
  id: string;
  organizerId: string;
  capacity: number;
  startsAt: string;
  durationMin: number;
  cancelled: boolean;
  adaptive: boolean;
};

const MIN = 60_000;
const DAY = 86_400_000;
const byJoined = (a: MemberLite, b: MemberLite) => a.joinedAt.localeCompare(b.joinedAt);

export const goingCount = (members: readonly MemberLite[]) => members.filter((x) => x.status === "going").length;

/** A Group can be joined until it starts. */
export const hasStarted = (g: GroupLite, now: Date) => new Date(g.startsAt).getTime() <= now.getTime();
export const hasEnded = (g: GroupLite, now: Date) => new Date(g.startsAt).getTime() + g.durationMin * MIN <= now.getTime();

export type Decision<T> = ({ ok: true } & T) | { ok: false; error: string };

/** Joining makes a Player Going if a place is free, or puts them on the Waitlist. */
export function joinDecision(g: GroupLite, members: readonly MemberLite[], playerId: string, now: Date): Decision<{ status: MemberStatus }> {
  if (g.cancelled) return { ok: false, error: "This Group was cancelled." };
  if (hasStarted(g, now)) return { ok: false, error: "This Group has already started." };
  if (members.some((x) => x.playerId === playerId)) return { ok: false, error: "You already joined this Group." };
  return { ok: true, status: goingCount(members) < g.capacity ? "going" : "waitlist" };
}

/** Leaving frees a place, given to the first Player on the Waitlist. The Organizer cancels instead. */
export function leaveDecision(
  g: GroupLite,
  members: readonly MemberLite[],
  playerId: string,
): Decision<{ removeId: string; promoteId: string | null }> {
  if (playerId === g.organizerId) return { ok: false, error: "The Organizer can't leave: cancel the Group instead." };
  const mine = members.find((x) => x.playerId === playerId);
  if (!mine) return { ok: false, error: "You're not in this Group." };
  if (mine.status === "waitlist") return { ok: true, removeId: mine.id, promoteId: null };
  const goingAfter = goingCount(members) - 1;
  const first = members.filter((x) => x.status === "waitlist").sort(byJoined)[0];
  return { ok: true, removeId: mine.id, promoteId: first && goingAfter < g.capacity ? first.id : null };
}

/** Players needed for a Group to go on after its Organizer leaves. */
export const MIN_TO_CONTINUE = 2;

/**
 * The Organizer leaves (ADR-0025): the earliest-joined Going member becomes the Organizer and the first
 * Player on the Waitlist gets the freed place. If fewer than 2 Players would be left, the Group is dissolved.
 */
export function organizerLeaveDecision(
  g: GroupLite,
  members: readonly MemberLite[],
): Decision<{ removeId: string; dissolve: boolean; newOrganizerId: string | null; promoteId: string | null }> {
  const mine = members.find((x) => x.playerId === g.organizerId);
  if (!mine) return { ok: false, error: "You're not in this Group." };
  if (g.cancelled) return { ok: false, error: "This Group was cancelled." };
  const others = members.filter((x) => x.status === "going" && x.playerId !== g.organizerId).sort(byJoined);
  const first = members.filter((x) => x.status === "waitlist").sort(byJoined)[0];
  const promote = first && others.length < g.capacity ? first : null;
  const after = others.length + (promote ? 1 : 0);
  if (after < MIN_TO_CONTINUE) return { ok: true, removeId: mine.id, dissolve: true, newOrganizerId: null, promoteId: null };
  const next = others[0] ?? promote;
  return { ok: true, removeId: mine.id, dissolve: false, newOrganizerId: next ? next.playerId : null, promoteId: promote ? promote.id : null };
}

export function playerState(members: readonly MemberLite[], playerId: string): { status: "none" | MemberStatus; position?: number } {
  const mine = members.find((x) => x.playerId === playerId);
  if (!mine) return { status: "none" };
  if (mine.status === "going") return { status: "going" };
  const queue = members.filter((x) => x.status === "waitlist").sort(byJoined);
  return { status: "waitlist", position: queue.findIndex((x) => x.id === mine.id) + 1 };
}

export type GroupButton = "join" | "waitlist" | "going" | "onWaitlist" | "organizer" | "closed";

export function buttonFor(g: GroupLite, members: readonly MemberLite[], playerId: string, now: Date): GroupButton {
  if (playerId === g.organizerId) return "organizer";
  const s = playerState(members, playerId).status;
  if (s === "going") return "going";
  if (s === "waitlist") return "onWaitlist";
  if (g.cancelled || hasStarted(g, now)) return "closed";
  return goingCount(members) < g.capacity ? "join" : "waitlist";
}

// ---- Start a group ----

export type NewGroupInput = {
  sport: SportKey;
  title: string;
  startsAt: string;
  durationMin: number;
  capacity: number;
};

export const CAPACITY_RANGE = { min: 2, max: 50 } as const;
export const MAX_DAYS_AHEAD = 60;
export const MIN_LEAD_MIN = 10;

/** Problems to show the Player; empty when the Group can be created. */
export function validateNewGroup(
  input: NewGroupInput,
  venue: { accessType: "public" | "booking" | "members"; sports: readonly SportKey[] },
  now: Date,
): string[] {
  const errors: string[] = [];
  if (venue.accessType === "members") errors.push("Groups can only be started at public or bookable Venues.");
  if (!venue.sports.includes(input.sport)) errors.push("This Venue doesn't offer that sport.");
  if (input.title.trim().length === 0) errors.push("Add a title.");
  const start = new Date(input.startsAt).getTime();
  if (Number.isNaN(start) || start < now.getTime() + MIN_LEAD_MIN * MIN) errors.push("Start at least 10 minutes from now.");
  else if (start > now.getTime() + MAX_DAYS_AHEAD * DAY) errors.push("Start within the next 60 days.");
  if (!Number.isInteger(input.capacity) || input.capacity < CAPACITY_RANGE.min || input.capacity > CAPACITY_RANGE.max)
    errors.push("Places must be between 2 and 50.");
  if (input.durationMin < 15 || input.durationMin > 8 * 60) errors.push("Duration must be between 15 minutes and 8 hours.");
  return errors;
}

// ---- Tabs ----

export type GroupTab = "today" | "week" | "adaptive";

const sameNYDay = (a: Date, b: { year: number; month: number; day: number }) => {
  const p = nyParts(a);
  return p.year === b.year && p.month === b.month && p.day === b.day;
};

/** Today (New York) · the next 7 days · Adaptive (any upcoming). Ended and cancelled Groups never show. */
export function inTab(g: GroupLite, tab: GroupTab, now: Date): boolean {
  if (g.cancelled || hasEnded(g, now)) return false;
  const start = new Date(g.startsAt);
  if (tab === "today") return sameNYDay(start, addDaysNY(now, 0));
  if (tab === "week") return start.getTime() - now.getTime() < 7 * DAY;
  return g.adaptive;
}

// ---- Labels ----

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "6:00 PM", always with minutes (Group times). */
export function clockLabel(date: Date): string {
  const p = nyParts(date);
  const h12 = p.hour % 12 === 0 ? 12 : p.hour % 12;
  return `${h12}:${String(p.minute).padStart(2, "0")} ${p.hour < 12 ? "AM" : "PM"}`;
}

/** "Today · 6:00 PM", "Tomorrow · 7:00 PM", "Sat · 10:00 AM", "Tue, Nov 24 · 6:30 PM". Boston time. */
export function dayTimeLabel(startsAt: string, now: Date): string {
  const start = new Date(startsAt);
  const p = nyParts(start);
  let day: string;
  if (sameNYDay(start, addDaysNY(now, 0))) day = "Today";
  else if (sameNYDay(start, addDaysNY(now, 1))) day = "Tomorrow";
  else if (start.getTime() - now.getTime() < 6 * DAY && start.getTime() > now.getTime()) day = WEEKDAYS[p.weekday];
  else day = `${WEEKDAYS[p.weekday]}, ${MONTHS[p.month - 1]} ${p.day}`;
  return `${day} · ${clockLabel(start)}`;
}

/** The tag pill on a Group card. */
export function groupTag(g: { beginnerFriendly: boolean; level: GroupLevel; adaptive: boolean }): {
  label: string;
  variant: "beginner" | "level" | "info";
} {
  if (g.beginnerFriendly) return { label: "Beginners welcome", variant: "beginner" };
  if (g.level === "beginner") return { label: "Beginner level", variant: "beginner" };
  if (g.level !== "all") return { label: `Level ${g.level.slice(-1)}`, variant: "level" };
  return { label: "Open to all", variant: "info" };
}

export const LEVEL_LABELS: Record<GroupLevel, string> = {
  all: "Open to all",
  beginner: "Beginner",
  level1: "Level 1",
  level2: "Level 2",
  level3: "Level 3",
};

/** "Found online by AI · 2 days ago" */
export function foundOnlineLabel(foundAt: string, now: Date): string {
  const days = Math.floor((now.getTime() - new Date(foundAt).getTime()) / DAY);
  const when = days <= 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
  return `Found online by AI · ${when}`;
}
