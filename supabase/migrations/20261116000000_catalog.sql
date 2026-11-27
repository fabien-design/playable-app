-- Catalog: public Venue facts collected from the web (ADR-0009).
-- Readable by anon/authenticated; writes only with the secret (service_role) key.

create table catalog_venues (
  id text primary key,
  name text not null,
  address text,
  lat double precision not null,
  lng double precision not null,
  sports text[] not null default '{}',
  access_type text,
  indoor boolean,
  opening_hours text,
  first_seen_at timestamptz,
  last_seen_at timestamptz,
  not_seen_since timestamptz,
  updated_at timestamptz not null default now()
);

create table catalog_facts (
  id bigint generated always as identity primary key,
  venue_id text not null references catalog_venues(id) on delete cascade,
  field text not null,
  value text not null check (value in ('yes','partial','no')),
  quote text not null,
  source_url text not null,
  source_name text not null,
  method text not null check (method in ('ai','parser')),
  observed_at timestamptz not null,
  unique (venue_id, field, source_url)
);

create table catalog_pages (
  url text primary key,
  kind text not null check (kind in ('list','park','other')),
  last_fetched_at timestamptz,
  status int
);

create index catalog_facts_venue_id_idx on catalog_facts(venue_id);

alter table catalog_venues enable row level security;
alter table catalog_facts enable row level security;
alter table catalog_pages enable row level security;

-- Supabase grants ALL on new public tables by default; RLS does not cover TRUNCATE.
revoke all on catalog_venues, catalog_facts, catalog_pages from anon, authenticated;
grant select on catalog_venues, catalog_facts to anon, authenticated;
grant all on catalog_venues, catalog_facts, catalog_pages to service_role;
grant usage, select on sequence catalog_facts_id_seq to service_role;

create policy "public read" on catalog_venues for select to anon, authenticated using (true);
create policy "public read" on catalog_facts for select to anon, authenticated using (true);
