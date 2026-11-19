# A catalog fact is unique per Venue, field, source and method

Date: 2026-11-19 (Slice 9, after the failed real run). Status: proposed (box `ai-fix`, not built yet).

## Context

ADR-0010 keeps both the AI fact and the parser fact for the same urbnparks page (cross-check). `catalog_facts` has `unique (venue_id, field, source_url)`, so the second insert fails: `duplicate key value violates unique constraint "catalog_facts_venue_id_field_source_url_key"`. `createSupabaseStore.addFacts` deletes the old rows before inserting, so the failure lost 2 facts (catalog_facts went from 14 to 12).

## Options weighed

1. Keep only one fact per field and source (merge AI and parser into one row): loses the "two sources" signal of ADR-0010.
2. Add `method` to the unique key. Chosen.

## Decision

- New migration: drop `catalog_facts_venue_id_field_source_url_key`, add `unique (venue_id, field, source_url, method)`. The user runs it in the Supabase SQL editor.
- `addFacts` must not lose data: insert first and delete the old rows after, or put the old rows back if the insert fails.

## Consequences

- An AI fact and a parser fact for the same field and page live side by side, and the app counts them as two sources.
