# Slice 3: Groups and Events

**Branch** `slice/3-groups-events` · **Read** docs/PRODUCT.md (Groups), CONTEXT.md (Group, Going, Waitlist, Event, Organizer)

## Goal

The Groups tab shows upcoming Groups and Events near the Player. A Player can Join, get on the Waitlist, Leave, and Start a group from a Venue.

## Tasks

1. Repositories: list Groups (filters: today, this week, adaptive; within 10 mi of the Player or map center), join (Going if a place is free, else Waitlist), leave (the first Waitlist member becomes Going), start a group (validations: public or booking Venue only, starts ≥ 10 min from now, ≤ 60 days ahead, capacity 2–50), cancel (Organizer only). Unit-test the join/leave/waitlist logic.
2. Groups screen as in the mockup: title, subtitle, SegmentedControl Today · This week · Adaptive, Group cards (title, Venue + distance, day and time, AvatarStack + "7/10 going", tag pill, button Join / Waitlist / Going ✓ with Leave), banner "Public venues only · report any behavior · code of conduct".
3. "Found online by AI" section with Event cards (tag "Found online by AI · 2 days ago", source name, **Open source** opens the URL, **Make it a group** opens Start a group prefilled with the Event's Venue, sport, time and title).
4. `app/group/new.tsx` modal (Start a group): sport (from the Venue's sports), title (placeholder "Pick-up basketball"), day, time (Boston time), duration, places, level, Beginners welcome, Adaptive sport.
5. Wire the venue card button: "Join · 6 PM pick-up" if the Venue has a Group today, else "Start a group". Show the Venue's Groups and Events on the Venue sheet.
6. Report a Group (flag icon): a short reason, stored locally, confirmation "A moderator will review this report".

## Acceptance criteria

- [ ] "Football 7v7" (14/14) shows **Waitlist**; joining it puts Alex on the Waitlist; when another member leaves, Alex becomes Going.
- [ ] Starting a group on Riverside Park Courts makes it appear in Today/This week and on the Venue sheet, with Alex as Organizer.
- [ ] Events open their source and can be turned into a Group.
- [ ] Times display in Boston time even if the phone is set to Paris.
