# Slices

Build in this order. One branch and one PR per slice; `main` must run after each merge. Hand Claude Code one slice at a time: "Implement docs/slices/01-map-venue.md".

| # | Slice | Branch | Demo-critical |
| --- | --- | --- | --- |
| 0 | [Scaffold, design system, database, seed](00-scaffold.md) | `slice/0-scaffold` | yes |
| 1 | [Map, venue card, Venue sheet](01-map-venue.md) | `slice/1-map-venue` | yes |
| 2 | [AI search and ranking](02-ai-search.md) | `slice/2-ai-search` | yes |
| 3 | [Groups and Events](03-groups-events.md) | `slice/3-groups-events` | yes |
| 4 | [Check-in, Targeted questions, Points](04-checkin.md) | `slice/4-checkin` | yes |
| 5 | [Report a problem (Correction)](05-correction.md) | `slice/5-correction` | nice to have |
| 6 | [Give and Profile](06-give-profile.md) | `slice/6-give-profile` | yes (persona switch), Give can be simple |
| 7 | Real Venues built by AI (ADR-0008, 0011) | `tg-slice7` → `tg-slice8` | done, PR #9 |
| 8 | Supabase Venue catalog (ADR-0009) | `tg-slice8` | done, PR #9 |
| 9 | AI reads any source (ADR-0010, 0012, 0014, 0015) | `tg-slice9` | in progress, see docs/HANDOFF.md |
| 10 | [Economy: Premium, Featured, Sponsored, Sponsor budgets (ADR-0016 to 0019)](10-economy.md) | `tg-slice10` | in progress |
| 11 | Richer Corrections | | next |
| 12 | Planning agent | | optional |

If time is short: slice 5 can be cut, and in slice 6 the Give screen can be a single "Give $5" card.
