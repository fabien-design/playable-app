# Local-first demo: an on-device database, no backend

**Status: amended by ADR-0008 and ADR-0009** (Venues are now real; statuses stay demo).

The first prototype runs entirely on the phone: a SQLite database on the device (`expo-sqlite`, with Drizzle for typed tables and queries), filled with fictional seed data on first launch, and nothing shared between phones. We chose this over a shared backend (Supabase was the alternative) because the prototype is needed within days and must not fail during a live demo with no network. Screens only talk to a repository layer, and the Drizzle schema mirrors what a Postgres/PostGIS backend would hold, so moving to a shared database later doesn't touch the screens.

## Consequences

- Groups created on one phone are invisible on another; every phone starts from the same seed.
- Distances are computed in the app (no PostGIS), which is fine for a few hundred Venues.
- Events are seeded mock data. The real AI scraper needs a server and comes after this prototype.
