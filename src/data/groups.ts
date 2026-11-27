// Groups and Events: repository functions and live hooks. Rules live in src/domain/groups.ts.
import { and, asc, eq, ne, notInArray } from "drizzle-orm";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { randomUUID } from "expo-crypto";
import { useMemo } from "react";

import { db } from "@/db/client";
import { events, groupMembers, groupReports, groups, notices, players, venues, type Event, type Group } from "@/db/schema";
import type { SportKey } from "@/domain/catalog";
import { haversineMi, type LatLng } from "@/domain/distance";
import { weeklySeries } from "@/domain/groupSeries";
import { groupNotices, type GroupChange } from "@/domain/groupNotices";
import {
  buttonFor,
  goingCount,
  joinDecision,
  leaveDecision,
  organizerLeaveDecision,
  playerState,
  validateNewGroup,
  type GroupButton,
  type GroupLevel,
  type MemberLite,
  type NewGroupInput,
} from "@/domain/groups";

import { useNow } from "./venues";

export const GROUPS_RADIUS_MI = 10;

export type GroupMemberView = MemberLite & { initials: string; name: string };

export type GroupView = Group & {
  venue: { id: string; name: string; lat: number; lng: number };
  distanceMi: number;
  members: GroupMemberView[];
  going: number;
  button: GroupButton;
  waitlistPosition?: number;
};

export type EventView = Event & { venue: { id: string; name: string; lat: number; lng: number }; distanceMi: number };

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

// ---- Hooks ----

/** Upcoming, not cancelled Groups within 10 mi of `origin` (or of one Venue), soonest first, for this Player. */
export function useGroupViews(origin: LatLng, playerId: string | null, opts: { venueId?: string } = {}): GroupView[] {
  const { data: groupRows } = useLiveQuery(
    db.select().from(groups).where(eq(groups.cancelled, false)).orderBy(asc(groups.startsAt)),
  );
  const { data: memberRows } = useLiveQuery(
    db
      .select({
        id: groupMembers.id,
        groupId: groupMembers.groupId,
        playerId: groupMembers.playerId,
        status: groupMembers.status,
        joinedAt: groupMembers.joinedAt,
        initials: players.initials,
        name: players.name,
      })
      .from(groupMembers)
      .innerJoin(players, eq(players.id, groupMembers.playerId)),
  );
  const { data: venueRows } = useLiveQuery(
    db.select({ id: venues.id, name: venues.name, lat: venues.lat, lng: venues.lng }).from(venues),
  );
  const now = useNow();
  const venueId = opts.venueId;

  return useMemo(() => {
    const venueById = new Map(venueRows.map((v) => [v.id, v]));
    const membersByGroup = new Map<string, GroupMemberView[]>();
    for (const m of memberRows) {
      const list = membersByGroup.get(m.groupId) ?? [];
      list.push(m);
      membersByGroup.set(m.groupId, list);
    }
    const out: GroupView[] = [];
    for (const g of groupRows) {
      if (venueId !== undefined && g.venueId !== venueId) continue;
      const venue = venueById.get(g.venueId);
      if (!venue) continue;
      const distanceMi = haversineMi(origin, venue);
      if (venueId === undefined && distanceMi > GROUPS_RADIUS_MI) continue;
      const members = (membersByGroup.get(g.id) ?? []).sort((a, b) => a.joinedAt.localeCompare(b.joinedAt));
      const state = playerId ? playerState(members, playerId) : { status: "none" as const };
      out.push({
        ...g,
        venue,
        distanceMi,
        members,
        going: goingCount(members),
        button: playerId ? buttonFor(g, members, playerId, now) : "join",
        waitlistPosition: state.status === "waitlist" ? state.position : undefined,
      });
    }
    return out;
  }, [groupRows, memberRows, venueRows, origin, playerId, now, venueId]);
}

/** Upcoming Events within 10 mi of `origin` (or at one Venue), soonest first. */
export function useEventViews(origin: LatLng, opts: { venueId?: string } = {}): EventView[] {
  const { data: eventRows } = useLiveQuery(db.select().from(events).orderBy(asc(events.startsAt)));
  const { data: venueRows } = useLiveQuery(
    db.select({ id: venues.id, name: venues.name, lat: venues.lat, lng: venues.lng }).from(venues),
  );
  const now = useNow();
  const venueId = opts.venueId;
  return useMemo(() => {
    const venueById = new Map(venueRows.map((v) => [v.id, v]));
    return eventRows.flatMap((e) => {
      const venue = venueById.get(e.venueId);
      if (!venue || new Date(e.startsAt).getTime() < now.getTime()) return [];
      if (venueId !== undefined && e.venueId !== venueId) return [];
      const distanceMi = haversineMi(origin, venue);
      if (venueId === undefined && distanceMi > GROUPS_RADIUS_MI) return [];
      return [{ ...e, venue, distanceMi }];
    });
  }, [eventRows, venueRows, origin, now, venueId]);
}

// ---- Actions ----

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Stores the Notices for a change; members are read after the change. */
function tellMembers(tx: Tx, g: Group, change: GroupChange, now: Date): void {
  const members = tx.select().from(groupMembers).where(eq(groupMembers.groupId, g.id)).all();
  const nameRows = tx.select({ id: players.id, name: players.name }).from(players).all();
  const names = new Map(nameRows.map((p) => [p.id, p.name]));
  const list = groupNotices(change, {
    groupTitle: g.title,
    organizerId: g.organizerId,
    capacity: g.capacity,
    members,
    name: (id) => names.get(id) ?? "A Player",
  });
  for (const n of list) {
    tx.insert(notices)
      .values({ id: randomUUID(), playerId: n.playerId, groupId: g.id, venueId: g.venueId, kind: n.kind, title: n.title, body: n.body, read: false, createdAt: now.toISOString() })
      .run();
  }
}

function loadGroup(groupId: string) {
  const g = db.select().from(groups).where(eq(groups.id, groupId)).get();
  const members = db.select().from(groupMembers).where(eq(groupMembers.groupId, groupId)).all();
  return { g, members };
}

/** Join: Going if a place is free, else Waitlist. */
export function joinGroup(groupId: string, playerId: string, now = new Date()): Result<{ status: "going" | "waitlist" }> {
  return db.transaction((tx) => {
    const g = tx.select().from(groups).where(eq(groups.id, groupId)).get();
    if (!g) return { ok: false as const, error: "This Group no longer exists." };
    const members = tx.select().from(groupMembers).where(eq(groupMembers.groupId, groupId)).all();
    const d = joinDecision(g, members, playerId, now);
    if (!d.ok) return d;
    tx.insert(groupMembers).values({ id: randomUUID(), groupId, playerId, status: d.status, joinedAt: now.toISOString() }).run();
    tellMembers(tx, g, { kind: "joined", actorId: playerId, status: d.status }, now);
    return { ok: true as const, status: d.status };
  });
}

/**
 * Leave: the first Player on the Waitlist gets the freed place. When the Organizer leaves, the earliest
 * Going member becomes the Organizer, or the Group is dissolved if fewer than 2 would be left (ADR-0025).
 */
export function leaveGroup(
  groupId: string,
  playerId: string,
  now = new Date(),
): Result<{ promotedPlayerId: string | null; dissolved?: boolean; newOrganizerId?: string | null }> {
  return db.transaction((tx) => {
    const g = tx.select().from(groups).where(eq(groups.id, groupId)).get();
    if (!g) return { ok: false as const, error: "This Group no longer exists." };
    const members = tx.select().from(groupMembers).where(eq(groupMembers.groupId, groupId)).all();
    const playerOf = (memberId: string | null) => (memberId ? (members.find((x) => x.id === memberId)?.playerId ?? null) : null);

    if (playerId === g.organizerId) {
      const o = organizerLeaveDecision(g, members);
      if (!o.ok) return o;
      tx.delete(groupMembers).where(eq(groupMembers.id, o.removeId)).run();
      if (o.dissolve) {
        tx.update(groups).set({ cancelled: true }).where(eq(groups.id, groupId)).run();
      } else {
        if (o.promoteId) tx.update(groupMembers).set({ status: "going" }).where(eq(groupMembers.id, o.promoteId)).run();
        tx.update(groups).set({ organizerId: o.newOrganizerId as string }).where(eq(groups.id, groupId)).run();
      }
      const promoted = playerOf(o.promoteId);
      tellMembers(tx, g, { kind: "organizerLeft", actorId: playerId, newOrganizerId: o.newOrganizerId, promotedId: promoted }, now);
      return { ok: true as const, promotedPlayerId: promoted, dissolved: o.dissolve, newOrganizerId: o.newOrganizerId };
    }

    const d = leaveDecision(g, members, playerId);
    if (!d.ok) return d;
    tx.delete(groupMembers).where(eq(groupMembers.id, d.removeId)).run();
    if (d.promoteId) tx.update(groupMembers).set({ status: "going" }).where(eq(groupMembers.id, d.promoteId)).run();
    const promoted = playerOf(d.promoteId);
    tellMembers(tx, g, { kind: "left", actorId: playerId, promotedId: promoted }, now);
    return { ok: true as const, promotedPlayerId: promoted };
  });
}

export type StartGroupInput = NewGroupInput & {
  venueId: string;
  level: GroupLevel;
  beginnerFriendly: boolean;
  adaptive: boolean;
};


function insertGroupWithOrganizer(tx: Tx, input: StartGroupInput, organizerId: string, now: Date): string {
  const id = randomUUID();
  tx.insert(groups)
    .values({
      id,
      venueId: input.venueId,
      organizerId,
      sport: input.sport,
      title: input.title.trim(),
      startsAt: input.startsAt,
      durationMin: input.durationMin,
      capacity: input.capacity,
      level: input.level,
      beginnerFriendly: input.beginnerFriendly,
      adaptive: input.adaptive,
      cancelled: false,
      createdAt: now.toISOString(),
    })
    .run();
  tx.insert(groupMembers).values({ id: randomUUID(), groupId: id, playerId: organizerId, status: "going", joinedAt: now.toISOString() }).run();
  return id;
}

/** Start a group: validated, the Organizer is Going. */
export function startGroup(input: StartGroupInput, organizerId: string, now = new Date()): { ok: true; id: string } | { ok: false; errors: string[] } {
  const venue = db.select().from(venues).where(eq(venues.id, input.venueId)).get();
  if (!venue) return { ok: false, errors: ["This Venue no longer exists."] };
  const errors = validateNewGroup(input, venue, now);
  if (errors.length) return { ok: false, errors };
  const id = db.transaction((tx) => insertGroupWithOrganizer(tx, input, organizerId, now));
  return { ok: true, id };
}

/** Premium: `count` weekly sessions, every one validated, all-or-nothing. */
export function startGroupSeries(
  input: StartGroupInput,
  organizerId: string,
  count: number,
  now = new Date(),
): { ok: true; ids: string[] } | { ok: false; errors: string[] } {
  const venue = db.select().from(venues).where(eq(venues.id, input.venueId)).get();
  if (!venue) return { ok: false, errors: ["This Venue no longer exists."] };
  let starts: string[];
  try {
    starts = weeklySeries(input.startsAt, count);
  } catch {
    return { ok: false, errors: ["Choose 2 to 4 sessions."] };
  }
  const sessions = starts.map((startsAt) => ({ ...input, startsAt }));
  const errors: string[] = [];
  sessions.forEach((s, i) => {
    for (const e of validateNewGroup(s, venue, now)) errors.push(i === 0 ? e : `Session ${i + 1}: ${e}`);
  });
  if (errors.length) return { ok: false, errors };
  const ids = db.transaction((tx) => sessions.map((s) => insertGroupWithOrganizer(tx, s, organizerId, now)));
  return { ok: true, ids };
}

/** Cancel: Organizer only. Every member is told. */
export function cancelGroup(groupId: string, playerId: string, now = new Date()): Result {
  const { g } = loadGroup(groupId);
  if (!g) return { ok: false, error: "This Group no longer exists." };
  if (g.organizerId !== playerId) return { ok: false, error: "Only the Organizer can cancel this Group." };
  db.transaction((tx) => {
    tx.update(groups).set({ cancelled: true }).where(eq(groups.id, groupId)).run();
    tellMembers(tx, g, { kind: "cancelled", actorId: playerId }, now);
  });
  return { ok: true };
}

export const REPORT_REASONS = ["Unsafe or abusive behavior", "Not at a public Venue", "Spam or fake Group", "Something else"] as const;

/** Report a Group, stored on the phone for a moderator. */
export function reportGroup(groupId: string, playerId: string, reason: string, note?: string): Result {
  db.insert(groupReports)
    .values({ id: randomUUID(), groupId, playerId, reason, note: note?.trim() || null, createdAt: new Date().toISOString() })
    .run();
  return { ok: true };
}

/** Dev only: a Going member (not the Organizer, not `exceptPlayerId`) leaves, to demo the Waitlist. */
export function devSomeoneLeaves(groupId: string, exceptPlayerId: string): Result<{ promotedPlayerId: string | null }> {
  const { g } = loadGroup(groupId);
  if (!g) return { ok: false, error: "This Group no longer exists." };
  const someone = db
    .select()
    .from(groupMembers)
    .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.status, "going"), ne(groupMembers.playerId, g.organizerId), ne(groupMembers.playerId, exceptPlayerId)))
    .get();
  if (!someone) return { ok: false, error: "No other Going member can leave." };
  return leaveGroup(groupId, someone.playerId);
}

/** Prefill for "Make it a group" from an Event. */
export function eventPrefill(e: { venueId: string; sport: SportKey; startsAt: string; title: string; beginnerFriendly: boolean; adaptive: boolean }) {
  return {
    venueId: e.venueId,
    sport: e.sport,
    startsAt: e.startsAt,
    title: e.title,
    beginnerFriendly: e.beginnerFriendly ? "1" : "0",
    adaptive: e.adaptive ? "1" : "0",
  };
}

export type DemoChange = "someoneJoins" | "someoneLeaves" | "organizerLeaves" | "organizerCancels";

/** Demo only: another Player changes this Group, so the active Player receives the Notices. */
export function simulateGroupChange(groupId: string, activePlayerId: string, what: DemoChange): Result<{ message: string }> {
  const { g, members } = loadGroup(groupId);
  if (!g) return { ok: false, error: "This Group no longer exists." };
  switch (what) {
    case "someoneJoins": {
      const inGroup = members.map((m) => m.playerId);
      const other = db.select().from(players).where(notInArray(players.id, [...inGroup, activePlayerId])).get();
      if (!other) return { ok: false, error: "No other Player can join." };
      const r = joinGroup(groupId, other.id);
      return r.ok ? { ok: true, message: `${other.name} joined.` } : r;
    }
    case "someoneLeaves": {
      const r = devSomeoneLeaves(groupId, activePlayerId);
      return r.ok ? { ok: true, message: "A member left." } : r;
    }
    case "organizerLeaves": {
      if (g.organizerId === activePlayerId) return { ok: false, error: "You're the Organizer: use Leave." };
      const r = leaveGroup(groupId, g.organizerId);
      return r.ok ? { ok: true, message: r.dissolved ? "The Organizer left: the Group was dissolved." : "The Organizer left and handed over." } : r;
    }
    case "organizerCancels": {
      if (g.organizerId === activePlayerId) return { ok: false, error: "You're the Organizer: use Cancel group." };
      const r = cancelGroup(groupId, g.organizerId);
      return r.ok ? { ok: true, message: "The Organizer cancelled the Group." } : r;
    }
  }
}
