# The business model is simulated in the demo: no real payment

Date: 2026-11-19 (Slice 10, Economy). Status: accepted.

## Context

The business model (docs/PRODUCT.md, "Business model") is: free to find and play; Premium at $34.99 per year; revenue from Sponsors (adaptive sport, health, equipment), featured Venue listings, then affiliation and ads; Points become Donations funded by Sponsors. The demo must show all of it. The app runs in Expo Go (ADR-0001) with no backend for Players (ADR-0003, ADR-0009).

## Options weighed

1. Real in-app purchase (`react-native-purchases`, `react-native-iap`): needs custom native code, so not Expo Go. Rejected for now.
2. A card form or a web checkout: collects payment details in a demo. Rejected.
3. Simulate it: a "Try Premium (demo)" switch, fictional Sponsors, fictional ads and affiliate offers, all labeled as demo. Chosen.

## Decision

- Premium is a flag on the Player in SQLite (`players.premiumSince`, null = free). The Premium screen shows "$34.99/year" and "Demo: no payment is taken". Turning it on or off is instant. Reset demo turns it off.
- No payment SDK, no card field, no store billing in this prototype.
- Every Sponsor, ad, featured listing and affiliate offer is fictional and named with "(example)", like the charities. Never a real organization (CLAUDE.md).

## Consequences

- Real billing later needs a development build (end of ADR-0001's Expo Go rule) and a server to check receipts: a new ADR.
- The store commission (15%) and prices stay in the financial plan, not in code, except the displayed price constant `PREMIUM.priceUsd = 34.99`.
