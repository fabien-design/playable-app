# Accessibility pictogram filters are free

Date: 2026-11-23. Status: accepted. Builds on ADR-0005, ADR-0017 and ADR-0020.

## Context

Players with disabilities want to filter the Map by each Accessibility pictogram, not only by the profile-based Accessible chip.

## Decision

- The **Filters** button on the Map opens a drawer; sliding it down closes it.
- At the top of the drawer, the 12 Accessibility pictograms can be chosen as filters. They are **free for every Player**. The project owner decided on 2026-11-23 that accessibility information is never paid (ADR-0017).
- A Venue passes only if **every** chosen pictogram is a Player-confirmed Yes, the same rule as the Accessible badge (`meetsNeeds`, ADR-0005). An estimated Yes or Unverified never passes.
- The Premium advanced filters (ADR-0017) stay below, in the same drawer.
- **Saving filters** and an **alert when a Venue becomes verified** are Premium, listed "after the demo".

## Consequences

- Locking a pictogram filter later needs a new ADR.
- Tests check that a free Player can filter by every pictogram and that estimated or Unverified Venues never pass.
