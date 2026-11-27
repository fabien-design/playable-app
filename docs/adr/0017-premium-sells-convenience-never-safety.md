# Premium sells convenience, never accessibility information

Date: 2026-11-19 (Slice 10, Economy). Status: accepted.

## Context

Premium ($34.99/year) promises alerts, advanced filters, booking help, group tools and no ads. Playable's promise is that every Player knows whether a Venue is really accessible. If accessibility facts were paid, the disabled Players the project exists for would pay to be safe.

## Decision

- Always free, for every Player: the Map, AI search, every Accessibility pictogram and its Confidence and Sources, the Accessible chip and badge (ADR-0005), the Accessibility profile ranking, Groups (join and start), Check-in, Correction, Give.
- Premium adds, in this demo:
  - **No ads**: Sponsored cards are hidden.
  - **Advanced filters**: Verified only, lighting, indoor, surface, open at a chosen time. "Verified only" uses the same rule as the badge (`meetsNeeds`, verified within 180 days); Unverified never passes a filter as accessible.
  - **Booking help** on Venues whose Access type is booking or fee: a checklist (what to ask, what to bring) and the Venue's public booking link when the Source has one.
  - **Group tools**: repeat a Group weekly (up to 4 sessions) and copy an invite text.
  - **Alerts**: listed on the Premium screen as "after the demo" (push notifications are out of scope, docs/PRODUCT.md).
- A locked feature shows a lock icon and the text "Premium", and opens the Premium screen. Never color alone.
- The domain rule is one function, `canUse(feature, player)` in `src/domain/premium.ts`; free features return true for everyone.

## Consequences

- Removing a free feature to push Premium needs a new ADR.
- Tests check that a free Player sees every pictogram state and the Accessible chip.
