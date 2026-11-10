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

If time is short: slice 5 can be cut, and in slice 6 the Give screen can be a single "Give $5" card.
