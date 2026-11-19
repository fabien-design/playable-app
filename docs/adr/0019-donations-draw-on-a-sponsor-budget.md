# Every Donation draws on a Sponsor's budget

Date: 2026-11-19 (Slice 10, Economy). Status: accepted. Refines slice 6 (Give).

## Context

500 Points = $5 to a partner charity, always paid by a Sponsor, never by Playable, and never money for the Player. Today `giveFive` picks a Sponsor name in turn and nothing limits the money. The financial plan sets Donations at 30% of each Sponsor's budget.

## Decision

- A `sponsors` table: id, name (fictional, "(example)"), kind (`adaptive` · `health` · `equipment`), `donationBudgetUsd`, `donatedUsd`.
- A Donation takes $5 from a Sponsor that has at least $5 left, in turn (`pickSponsor` in `src/domain/donation.ts`), and records `sponsorId`. Points, the Donation row and the Sponsor's `donatedUsd` change in one transaction.
- If no Sponsor has $5 left, Give is refused with "Donations are paused until a Sponsor adds funds. Your Points are kept." The Points stay.
- The Give screen shows which Sponsors fund Donations and how much is left (demo numbers).
- Points are never converted to cash, credit or Premium.

## Consequences

- The app can never give money it does not have from a Sponsor.
- Reset demo restores the Sponsor budgets.
