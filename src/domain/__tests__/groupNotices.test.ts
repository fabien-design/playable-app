import { groupNotices, timeAgoLabel, type NoticeContext } from "../groupNotices";
import { organizerLeaveDecision, type GroupLite, type MemberLite } from "../groups";

const m = (playerId: string, status: "going" | "waitlist", joinedAt: string): MemberLite => ({ id: `m-${playerId}`, playerId, status, joinedAt });
const names: Record<string, string> = { org: "Olivia Organizer", you: "Yann You", sam: "Sam Smith", wl: "Wendy Wait" };
const ctx = (members: MemberLite[], over: Partial<NoticeContext> = {}): NoticeContext => ({
  groupTitle: "Pickup run",
  organizerId: "org",
  capacity: 4,
  members,
  name: (id) => names[id] ?? id,
  ...over,
});
const g: GroupLite = { id: "g", organizerId: "org", capacity: 3, startsAt: "2026-12-01T23:00:00Z", durationMin: 90, cancelled: false, adaptive: false };

describe("groupNotices", () => {
  it("joined: tells the Organizer, with the count", () => {
    const n = groupNotices({ kind: "joined", actorId: "sam", status: "going" }, ctx([m("org", "going", "1"), m("sam", "going", "2")]));
    expect(n).toEqual([{ playerId: "org", kind: "member_joined", title: "Sam joined Pickup run", body: "2 / 4 going" }]);
  });

  it("joined by the Organizer: nobody is told", () => {
    expect(groupNotices({ kind: "joined", actorId: "org", status: "going" }, ctx([m("org", "going", "1")]))).toEqual([]);
  });

  it("left with a promotion: Organizer and promoted Player are told", () => {
    const n = groupNotices({ kind: "left", actorId: "sam", promotedId: "wl" }, ctx([m("org", "going", "1"), m("you", "going", "2"), m("wl", "going", "4")]));
    expect(n.map((x) => [x.playerId, x.kind])).toEqual([
      ["org", "member_left"],
      ["wl", "promoted"],
    ]);
  });

  it("left so only you and the Organizer remain: you get few_left", () => {
    const n = groupNotices({ kind: "left", actorId: "sam", promotedId: null }, ctx([m("org", "going", "1"), m("you", "going", "2")]));
    expect(n.map((x) => [x.playerId, x.kind])).toEqual([
      ["org", "member_left"],
      ["you", "few_left"],
    ]);
    expect(n[1].title).toBe("Only 2 left in Pickup run");
  });

  it("cancelled: every member but the Organizer, Waitlist included", () => {
    const n = groupNotices({ kind: "cancelled", actorId: "org" }, ctx([m("org", "going", "1"), m("you", "going", "2"), m("wl", "waitlist", "3")]));
    expect(n.map((x) => x.playerId)).toEqual(["you", "wl"]);
    expect(n.every((x) => x.kind === "cancelled")).toBe(true);
  });

  it("organizer left and handed over: new Organizer and the others are told", () => {
    const n = groupNotices(
      { kind: "organizerLeft", actorId: "org", newOrganizerId: "you", promotedId: null },
      ctx([m("you", "going", "2"), m("sam", "going", "3")]),
    );
    expect(n.map((x) => [x.playerId, x.kind])).toEqual([
      ["you", "new_organizer"],
      ["sam", "organizer_left"],
    ]);
    expect(n[1].body).toContain("Yann is now the Organizer");
  });

  it("organizer left and the Group dissolved: everyone left is told", () => {
    const n = groupNotices({ kind: "organizerLeft", actorId: "org", newOrganizerId: null, promotedId: null }, ctx([m("you", "going", "2")]));
    expect(n).toHaveLength(1);
    expect(n[0]).toMatchObject({ playerId: "you", kind: "dissolved", title: "Pickup run was dissolved" });
  });
});

describe("organizerLeaveDecision", () => {
  it("only you and the Organizer: the Group is dissolved", () => {
    const d = organizerLeaveDecision(g, [m("org", "going", "1"), m("you", "going", "2")]);
    expect(d).toEqual({ ok: true, removeId: "m-org", dissolve: true, newOrganizerId: null, promoteId: null });
  });

  it("two others: the earliest joined becomes the Organizer", () => {
    const d = organizerLeaveDecision(g, [m("org", "going", "1"), m("sam", "going", "3"), m("you", "going", "2")]);
    expect(d).toEqual({ ok: true, removeId: "m-org", dissolve: false, newOrganizerId: "you", promoteId: null });
  });

  it("full Group: the first on the Waitlist gets the place", () => {
    const d = organizerLeaveDecision(g, [m("org", "going", "1"), m("you", "going", "2"), m("sam", "going", "3"), m("wl", "waitlist", "4")]);
    expect(d).toEqual({ ok: true, removeId: "m-org", dissolve: false, newOrganizerId: "you", promoteId: "m-wl" });
  });

  it("one Going + one on the Waitlist is enough to continue", () => {
    const small = { ...g, capacity: 2 };
    const d = organizerLeaveDecision(small, [m("org", "going", "1"), m("you", "going", "2"), m("wl", "waitlist", "3")]);
    expect(d.ok && d.dissolve).toBe(false);
  });

  it("not a member: refused", () => {
    expect(organizerLeaveDecision(g, [m("you", "going", "2")]).ok).toBe(false);
  });
});

describe("timeAgoLabel", () => {
  const now = new Date("2026-11-27T12:00:00Z");
  it.each([
    ["2026-11-27T11:59:40Z", "Just now"],
    ["2026-11-27T11:55:00Z", "5 min ago"],
    ["2026-11-27T09:00:00Z", "3 h ago"],
    ["2026-11-26T10:00:00Z", "Yesterday"],
    ["2026-11-24T10:00:00Z", "3 days ago"],
  ])("%s -> %s", (iso, label) => {
    expect(timeAgoLabel(iso, now)).toBe(label);
  });
});
