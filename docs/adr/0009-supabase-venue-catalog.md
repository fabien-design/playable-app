# Supabase hosts the public Venue catalog

Status: amended by ADR-0010.

Amends ADR-0003 (local-first, no backend). The first Venues were built by AI from a few pages (ADR-0008). To cover every public basketball court, the Venue list needs to be shared, refreshed and bigger than a seed file.

## Decision

- The public Venue **Catalog** lives in Supabase (hosted Postgres): tables `catalog_venues`, `catalog_facts`, `catalog_pages`.
- The app reads it with the publishable key under read-only Row Level Security (RLS), and keeps its on-device SQLite as an offline cache.
- Players, confirmations and the Accessibility profile stay on the phone. No personal data goes to Supabase.
- The Catalog is filled by `npm run ingest`, run on the PC with the secret key (`SUPABASE_SECRET_KEY`). It never goes into the app and is never `EXPO_PUBLIC_`. It also always exports `src/db/seed/ai/venues.json`, the offline copy bundled with the app; without the key it runs offline on a local copy.
- urbnparks.com basketball pages are read by a plain parser (no AI): the Basic Info block has a fixed layout. robots.txt allows bots. Rate: 1 request per second, user agent `PlayableDemoBot`. The site's embedded Google key is never used.
- A page is re-read only when it is older than 2 days.
- Addresses are geocoded with OpenStreetMap Nominatim, at 1 request per second.
- "Restrooms: Yes" is not an accessibility fact. Only "Restrooms: No" gives "no accessible restroom". Lights give lighting.
- A Venue missing from a source is marked "not seen". It is never deleted (not removed).
- A server schedule (pg_cron) is later work.

## Consequences

- Facts from the parser are shown with the public page as their Source (URL, date).
- Nothing is accessible on a parsed fact alone (ADR-0005).
- The rule "No backend" becomes "No backend except the read-only Supabase catalog".
- Without network, the app works from its SQLite copy.
