# Slice 6: Give and Profile

**Branch** `slice/6-give-profile` · **Read** docs/PRODUCT.md (Give, Profile), CONTEXT.md (Points, Donation, Sponsor, Accessibility profile)

## Goal

Players turn Points into sponsor-funded Donations, and the demo can switch between Alex and Maya, edit the Accessibility profile and reset.

## Tasks

1. Give screen: balance with progress to 500, how to earn, daily and monthly goals (computed from the ledger), charity cards (fictional, "Example partners: real partners to be signed"), **Give $5** (needs ≥ 500 Points) → choose a charity → confirm → receipt "Funded by [Sponsor]. Playable never pays out money to Players." Donation history and a community total (seed number + the Player's donations).
2. Profile screen: persona switch Alex ↔ Maya (sets `isActive`; all screens follow), Accessibility profile (12 pictogram toggles, "used only to rank Venues for you"), favorite sports, Home / Work set from current location or map center, **Reset demo** (confirm, then `resetDemo()`), About (demo data notice, attribution placeholder). Remove the slice-0 debug text.
3. Tests: a Donation of 500 Points never makes the balance negative; Reset demo restores the seed.

## Acceptance criteria

- [ ] Alex at 510 can give $5; the balance becomes 10 and the receipt shows.
- [ ] Switching to Maya changes the wheelchair badges on the map and the search ranking.
- [ ] Reset demo brings back Alex with 460 Points and the original Groups.
