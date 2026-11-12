import {
  buttonFor,
  dayTimeLabel,
  foundOnlineLabel,
  groupTag,
  inTab,
  joinDecision,
  leaveDecision,
  playerState,
  validateNewGroup,
  type GroupLite,
  type MemberLite,
} from "../groups";
import { nyToUtc } from "../time";

const NOW = nyToUtc(2026, 11, 10, 9, 0); // Tue Nov 10, 9:00 AM New York
const at = (d: number, h: number, m = 0) => nyToUtc(2026, 11, 10 + d, h, m).toISOString();

const group = (o: Partial<GroupLite> = {}): GroupLite => ({
  id: "g",
  organizerId: "org",
  capacity: 3,
  startsAt: at(0, 18),
  durationMin: 90,
  cancelled: false,
  adaptive: false,
  ...o,
});
const m = (playerId: string, status: MemberLite["status"], minutes: number): MemberLite => ({
  id: `m_${playerId}`,
  playerId,
  status,
  joinedAt: new Date(NOW.getTime() - (100 - minutes) * 60_000).toISOString(),
});

describe("join / leave / Waitlist", () => {
  const full = [m("org", "going", 0), m("b", "going", 1), m("c", "going", 2)];

  it("makes a Player Going when a place is free, else puts them on the Waitlist", () => {
    expect(joinDecision(group(), full.slice(0, 2), "alex", NOW)).toEqual({ ok: true, status: "going" });
    expect(joinDecision(group(), full, "alex", NOW)).toEqual({ ok: true, status: "waitlist" });
  });

  it("refuses to join twice, a cancelled Group, or one that already started", () => {
    expect(joinDecision(group(), full, "b", NOW)).toMatchObject({ ok: false });
    expect(joinDecision(group({ cancelled: true }), [], "alex", NOW)).toMatchObject({ ok: false });
    expect(joinDecision(group({ startsAt: at(0, 8) }), [], "alex", NOW)).toMatchObject({ ok: false });
  });

  it("gives the freed place to the first Player on the Waitlist", () => {
    const members = [...full, m("alex", "waitlist", 3), m("maya", "waitlist", 4)];
    expect(leaveDecision(group(), members, "b")).toEqual({ ok: true, removeId: "m_b", promoteId: "m_alex" });
    // Leaving the Waitlist frees no place.
    expect(leaveDecision(group(), members, "maya")).toEqual({ ok: true, removeId: "m_maya", promoteId: null });
    expect(leaveDecision(group(), full.slice(0, 2), "b")).toEqual({ ok: true, removeId: "m_b", promoteId: null });
  });

  it("does not let the Organizer leave (they cancel instead) or a non-member leave", () => {
    expect(leaveDecision(group(), full, "org")).toMatchObject({ ok: false });
    expect(leaveDecision(group(), full, "zoe")).toMatchObject({ ok: false });
  });

  it("knows the Player's state and Waitlist position", () => {
    const members = [...full, m("maya", "waitlist", 3), m("alex", "waitlist", 4)];
    expect(playerState(members, "alex")).toEqual({ status: "waitlist", position: 2 });
    expect(playerState(members, "b")).toEqual({ status: "going" });
    expect(playerState(members, "zoe")).toEqual({ status: "none" });
  });

  it("picks the card button", () => {
    expect(buttonFor(group(), full.slice(0, 2), "alex", NOW)).toBe("join");
    expect(buttonFor(group(), full, "alex", NOW)).toBe("waitlist");
    expect(buttonFor(group(), full, "b", NOW)).toBe("going");
    expect(buttonFor(group(), [...full, m("alex", "waitlist", 3)], "alex", NOW)).toBe("onWaitlist");
    expect(buttonFor(group(), full, "org", NOW)).toBe("organizer");
    expect(buttonFor(group({ startsAt: at(0, 6) }), full, "alex", NOW)).toBe("closed");
  });
});

describe("validateNewGroup", () => {
  const venue = { accessType: "public" as const, sports: ["basketball" as const] };
  const ok = { sport: "basketball" as const, title: "Pick-up basketball", startsAt: at(0, 18), durationMin: 90, capacity: 10 };

  it("accepts a valid Group", () => {
    expect(validateNewGroup(ok, venue, NOW)).toEqual([]);
  });

  it("refuses members-only Venues, other sports, bad times and capacities", () => {
    expect(validateNewGroup(ok, { ...venue, accessType: "members" }, NOW)).toContain("Groups can only be started at public or bookable Venues.");
    expect(validateNewGroup({ ...ok, sport: "tennis" }, venue, NOW)).toContain("This Venue doesn't offer that sport.");
    expect(validateNewGroup({ ...ok, startsAt: new Date(NOW.getTime() + 5 * 60_000).toISOString() }, venue, NOW)).toContain(
      "Start at least 10 minutes from now.",
    );
    expect(validateNewGroup({ ...ok, startsAt: at(61, 18) }, venue, NOW)).toContain("Start within the next 60 days.");
    expect(validateNewGroup({ ...ok, capacity: 1 }, venue, NOW)).toContain("Places must be between 2 and 50.");
    expect(validateNewGroup({ ...ok, capacity: 51 }, venue, NOW)).toContain("Places must be between 2 and 50.");
    expect(validateNewGroup({ ...ok, title: "  " }, venue, NOW)).toContain("Add a title.");
  });
});

describe("tabs and labels", () => {
  it("splits Groups into Today, This week and Adaptive", () => {
    expect(inTab(group({ startsAt: at(0, 18) }), "today", NOW)).toBe(true);
    expect(inTab(group({ startsAt: at(1, 18) }), "today", NOW)).toBe(false);
    expect(inTab(group({ startsAt: at(6, 18) }), "week", NOW)).toBe(true);
    expect(inTab(group({ startsAt: at(8, 18) }), "week", NOW)).toBe(false);
    expect(inTab(group({ startsAt: at(8, 18), adaptive: true }), "adaptive", NOW)).toBe(true);
    expect(inTab(group({ startsAt: at(0, 7) }), "today", NOW)).toBe(false); // ended
    expect(inTab(group({ cancelled: true }), "today", NOW)).toBe(false);
  });

  it("labels days and times in Boston time", () => {
    expect(dayTimeLabel(at(0, 18), NOW)).toBe("Today · 6:00 PM");
    expect(dayTimeLabel(at(1, 19), NOW)).toBe("Tomorrow · 7:00 PM");
    expect(dayTimeLabel(at(4, 10), NOW)).toBe("Sat · 10:00 AM");
    expect(dayTimeLabel(at(14, 18, 30), NOW)).toBe("Tue, Nov 24 · 6:30 PM");
  });

  it("tags Groups as in the mockup", () => {
    expect(groupTag({ beginnerFriendly: true, level: "all", adaptive: false })).toEqual({ label: "Beginners welcome", variant: "beginner" });
    expect(groupTag({ beginnerFriendly: false, level: "level2", adaptive: false })).toEqual({ label: "Level 2", variant: "level" });
    expect(groupTag({ beginnerFriendly: false, level: "all", adaptive: true })).toEqual({ label: "Open to all", variant: "info" });
  });

  it('says when an Event was found online', () => {
    expect(foundOnlineLabel(new Date(NOW.getTime() - 2 * 86_400_000).toISOString(), NOW)).toBe("Found online by AI · 2 days ago");
    expect(foundOnlineLabel(new Date(NOW.getTime() - 3_600_000).toISOString(), NOW)).toBe("Found online by AI · today");
  });
});
