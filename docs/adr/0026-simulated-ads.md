# Simulated ads for the demo

Date: 2026-11-27. Status: accepted. Builds on ADR-0016 (Premium is a demo switch) and ADR-0018 (paid placement is labeled). Asked in the first colleague feedback round to show the ad-funded model.

## Decision

- **Launch ad**: a full-screen ad shows once when the app starts (after the Player loads). It can be closed after 3 seconds.
- **Every 10 taps**: another full-screen ad after every 10 counted taps anywhere in the app. Scrolls are not taps (finger moved more than 10 pt). Taps in the Waze-style Check-in questions (`/checkin/*`) and on Premium are **not counted**. Rule in `src/domain/ads.ts` (`onTap`).
- **Menu blocks**: a banner ad block in Groups, Give and Profile (`AdBanner`).
- Every ad is labeled **Ad**, comes from a fictional Sponsor ending with "(example)", has no real link, and offers "Remove ads with Premium".
- **Premium Players see no ads at all** ("No ads" is the first Premium benefit).
- Ads never change ranking, results or the Accessible badge.

## Consequences

- No ad SDK (it would need native code, outside Expo Go). Creatives are in `AD_CREATIVES`.
