// Group Notices: who is told what when a Group changes. Pure TypeScript: no React, no DB.
// One function per change keeps new cases (feedback rounds) easy to add: add a GroupChange kind
// and its branch in groupNotices(). See ADR-0025.

import type { MemberLite } from "./groups";

export type NoticeKind =
  | "member_joined" // to the Organizer
  | "member_left" // to the Organizer
  | "few_left" // to the remaining Going members, when 2 or fewer are left
  | "promoted" // to the Player moved from the Waitlist to Going
  | "cancelled" // to every member, the Organizer cancelled
  | "organizer_left" // to every member, someone else is the Organizer now
  | "new_organizer" // to the member who became the Organizer
  | "dissolved"; // to every member: the Organizer left and too few were left to play

export type GroupChange =
  | { kind: "joined"; actorId: string; status: "going" | "waitlist" }
  | { kind: "left"; actorId: string; promotedId: string | null }
  | { kind: "cancelled"; actorId: string }
  | { kind: "organizerLeft"; actorId: string; newOrganizerId: string | null; promotedId: string | null };

export type NoticeContext = {
  groupTitle: string;
  organizerId: string; // before the change
  capacity: number;
  /** Members after the change (the one who left is gone, a promoted one is Going). */
  members: readonly MemberLite[];
  name: (playerId: string) => string;
};

export type GroupNotice = { playerId: string; kind: NoticeKind; title: string; body: string };

/** Going count below which a Group can't really be played. */
export const FEW_LEFT = 2;

const firstName = (full: string) => full.split(" ")[0] || full;

export function groupNotices(change: GroupChange, ctx: NoticeContext): GroupNotice[] {
  const t = ctx.groupTitle;
  const going = ctx.members.filter((m) => m.status === "going");
  const goingLine = `${going.length} / ${ctx.capacity} going`;
  const everyoneBut = (...ids: (string | null)[]) => ctx.members.filter((m) => !ids.includes(m.playerId)).map((m) => m.playerId);
  const out: GroupNotice[] = [];
  const add = (playerId: string, kind: NoticeKind, title: string, body: string) => out.push({ playerId, kind, title, body });

  switch (change.kind) {
    case "joined": {
      if (change.actorId === ctx.organizerId) break;
      const who = firstName(ctx.name(change.actorId));
      if (change.status === "going") add(ctx.organizerId, "member_joined", `${who} joined ${t}`, goingLine);
      else add(ctx.organizerId, "member_joined", `${who} is on the Waitlist for ${t}`, "Your Group is full.");
      break;
    }
    case "left": {
      const who = firstName(ctx.name(change.actorId));
      add(ctx.organizerId, "member_left", `${who} left ${t}`, change.promotedId ? `${firstName(ctx.name(change.promotedId))} got the free place. ${goingLine}.` : goingLine);
      if (change.promotedId) add(change.promotedId, "promoted", `You're in: ${t}`, "A place opened up and you moved from the Waitlist to Going.");
      if (going.length <= FEW_LEFT) {
        for (const m of going) {
          if (m.playerId === ctx.organizerId || m.playerId === change.promotedId) continue;
          add(m.playerId, "few_left", `Only ${going.length} left in ${t}`, `${who} left. The Organizer may cancel if nobody else joins.`);
        }
      }
      break;
    }
    case "cancelled": {
      for (const id of everyoneBut(change.actorId)) add(id, "cancelled", `${t} was cancelled`, "The Organizer cancelled this Group.");
      break;
    }
    case "organizerLeft": {
      const who = firstName(ctx.name(change.actorId));
      if (change.newOrganizerId === null) {
        for (const id of everyoneBut(change.actorId)) {
          add(id, "dissolved", `${t} was dissolved`, `${who}, the Organizer, left and not enough players were left. Start a new Group from the Venue.`);
        }
        break;
      }
      const next = firstName(ctx.name(change.newOrganizerId));
      add(change.newOrganizerId, "new_organizer", `You're now the Organizer of ${t}`, `${who} left the Group. ${goingLine}.`);
      if (change.promotedId) add(change.promotedId, "promoted", `You're in: ${t}`, "A place opened up and you moved from the Waitlist to Going.");
      for (const id of everyoneBut(change.actorId, change.newOrganizerId, change.promotedId)) {
        add(id, "organizer_left", `${who} left ${t}`, `${next} is now the Organizer. ${goingLine}.`);
      }
      break;
    }
  }
  return out;
}

/** Icon and accessible label for each kind (icon + text, never color alone). */
export const NOTICE_ICON: Record<NoticeKind, string> = {
  member_joined: "account-plus-outline",
  member_left: "account-minus-outline",
  few_left: "account-alert-outline",
  promoted: "party-popper",
  cancelled: "calendar-remove-outline",
  organizer_left: "account-switch-outline",
  new_organizer: "crown-outline",
  dissolved: "account-group-outline",
};

/** "Just now", "5 min ago", "2 h ago", "Yesterday", "3 days ago". */
export function timeAgoLabel(iso: string, now: Date): string {
  const min = Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (min < 1) return "Just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? "Yesterday" : `${d} days ago`;
}
