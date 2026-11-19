# Paid placement is labeled and never changes ranking or accessibility

Date: 2026-11-19 (Slice 10, Economy). Status: accepted.

## Context

Revenue also comes from featured Venue listings, ads and affiliation. A Player chooses where to travel from the ranked list and the Accessible badge. If money moved a Venue up, or made it look accessible, the badge would lie (ADR-0005).

## Decision

- **Featured Venue**: at most one per results list, shown in its own slot above the ranked results with the label "Featured" and an icon. The ranked results keep their order and still include that Venue at its own rank. A Featured Venue shows its real Pictogram states; it gets the Accessible badge only through `meetsNeeds`, like any Venue.
- **Sponsored card** (the ad): one fictional card from a Sponsor, labeled "Sponsored", after the 3rd result and in the Groups list, for free Players only. It is chosen on the phone by the searched sport alone. The Accessibility profile, location and Player identity are never used to pick it and never leave the phone.
- **Affiliate link**: a "Gear for <sport>" card on the Venue sheet, fictional shop, labeled "Affiliate link: Playable may earn a commission". In the demo it opens an info sheet, not a real shop.
- All of it is one pure function, `composeResults(ranked, featured, ad, isPremium)` in `src/domain/sponsored.ts`, which never reorders `ranked`.

## Consequences

- Sponsors buy visibility, not trust: "featured" and "accessible" are never the same signal.
- Personal data stays on the phone (CLAUDE.md "Never send personal data").
