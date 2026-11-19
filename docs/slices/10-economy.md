## Goal

The demo shows how Playable earns money without touching safety: a simulated Premium, labeled paid placement, and Donations funded by Sponsor budgets (ADR-0016 to 0019).

## Tasks

1. Schema and seed: `sponsors`, `featured_listings`, `sponsored_cards`, `affiliate_offers`, `players.premiumSince`, `donations.sponsorId`. Three fictional Sponsors "(example)".
2. Domain rules in `src/domain/` (pure, tested): Sponsor budget turn order, `composeResults` (Featured slot, ranking unchanged), Premium feature gates.
3. Data hooks in `src/data/` for Premium, ads, Featured and Sponsor budgets.
4. UI: Premium screen, advanced filters, Sponsored card, Featured slot, Gear card, Booking help, Repeat weekly, Give with Sponsor budgets.
5. Reset demo restores Sponsors and turns Premium off.

## Acceptance criteria

- [ ] A free Player sees every pictogram, Confidence, Source and the Accessible badge as before.
- [ ] Profile → Premium shows "$34.99/year", "Demo: no payment is taken", Start / End Premium (demo).
- [ ] A free Player sees one "Sponsored" card after the 3rd Map result and in Groups. Premium hides it.
- [ ] At most one "Featured" Venue sits above the ranked results. The ranked order is unchanged and Featured never grants the Accessible badge.
- [ ] Premium unlocks advanced filters, Booking help and Repeat weekly. Locked features show a lock icon and "Premium".
- [ ] The Venue sheet shows "Gear for <sport>" labeled "Affiliate link: Playable may earn a commission".
- [ ] Each Donation takes $5 from a Sponsor budget, in turn. When none has $5 left, Give shows "Donations are paused until a Sponsor adds funds. Your Points are kept."
- [ ] `npm test`, typecheck, lint and the Android export pass.
- [ ] Phone check: free vs Premium Map, Featured slot, Give until budgets run out, Reset demo.
