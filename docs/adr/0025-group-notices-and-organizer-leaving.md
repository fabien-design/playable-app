# Group Notices, and the Organizer can leave

Date: 2026-11-27. Status: accepted. Changes one rule of Slice 3 ("The Organizer can't leave: cancel the Group instead"). Asked in the first colleague feedback round.

## Context

Players were not told when a Group they are in changes. The colleagues' example: the Organizer leaves and only you and the Organizer were Going, so the Group is gone without anyone saying so.

## Decision

- A **Notice** is stored on the phone (`notices` table) for each Player concerned by a Group change. Who gets what is one pure function, `groupNotices()` in `src/domain/groupNotices.ts`:
  | Change | Told |
  | --- | --- |
  | A Player joins (Going or Waitlist) | the Organizer |
  | A Player leaves | the Organizer; the promoted Player ("You're in"); the other Going members if 2 or fewer are left |
  | The Organizer cancels | every member, Waitlist included |
  | The Organizer leaves, 2+ Players left | the new Organizer ("You're now the Organizer"), every other member |
  | The Organizer leaves, fewer than 2 left | every member: the Group is **dissolved** (cancelled) |
- The Organizer may now leave (`organizerLeaveDecision()`): the earliest-joined Going member becomes the Organizer and the first on the Waitlist gets the freed place. If fewer than 2 Players would be left, the Group is dissolved.
- Notices show behind a bell on Groups (with an unread count) and as a badge on the Groups tab. Tapping one shows the Venue on the Map. They are marked read when the Notices screen is opened.
- Demo: Players and Groups are on one phone, so a dev-only "Demo: simulate a change" link on a Group card makes another Player act (Organizer leaves or cancels; someone joins or leaves).
- No push notifications: they need a server and a build outside Expo Go.

## Consequences

- New cases (time changed, Venue changed, reminder before start) are a new `GroupChange` kind and one branch in `groupNotices()`.
