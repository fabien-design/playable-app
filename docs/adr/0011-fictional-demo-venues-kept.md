# Fictional "(demo)" Venues stay next to the real ones

Date: 2026-11-16 (Slice 7). Status: accepted. Amends ADR-0008.

## Context

ADR-0008 replaced the fictional seed with the real Venues built by AI. Real Venues only get demo statuses that are never verified, so the map could no longer show a Verified pictogram, an estimated Yes, Partial or a conflict. The user asked to keep mocked data.

## Options weighed

1. Real Venues only (ADR-0008 as written): honest, but the demo loses half its states.
2. Fake "verified" statuses on real Venues: rejected, it would claim a real place is accessible.
3. Bring back the old fictional Venues, named with a "(demo)" suffix, next to the real ones. Chosen.

## Decision

- 30 fictional Venues (`src/db/seed/demoVenues.ts`) whose names end with "(demo)" are seeded with their old observation profiles (verified, estimated, partial, no, unverified, conflict).
- Real Venues keep demo statuses that are never verified, plus their sourced AI or parser facts.
- Seed counts in tests: 14 original real + crawled real + 30 demo.

## Consequences

- Every Pictogram state can be shown on the phone.
- The "(demo)" suffix keeps fiction visibly apart from real places. CLAUDE.md records the rule.
