import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type CatalogVenue = {
  id: string;
  name: string;
  address?: string | null;
  lat: number;
  lng: number;
  sports: string[];
  accessType?: string | null;
  indoor?: boolean | null;
  openingHours?: string | null;
  surfaceLabel?: string | null;
  firstSeenAt?: string | null;
  lastSeenAt?: string | null;
  notSeenSince?: string | null;
};

export type CatalogFact = {
  venueId: string;
  field: string;
  value: "yes" | "partial" | "no";
  quote: string;
  sourceUrl: string;
  sourceName: string;
  method: "ai" | "parser";
  observedAt: string;
};

export type PageKind = "list" | "park" | "other";
export type NewFact = Omit<CatalogFact, "venueId">;

export interface CatalogStore {
  upsertVenue(v: CatalogVenue): Promise<void>;
  addFacts(venueId: string, sourceUrl: string, facts: NewFact[]): Promise<void>;
  recordPage(url: string, kind: PageKind, fetchedAt: Date, status: number): Promise<void>;
  pagesDue(urls: string[], now: Date, maxAgeDays?: number): Promise<string[]>;
  markNotSeen(sourcePrefix: string, seenIds: string[], now: Date): Promise<void>;
  allVenues(): Promise<CatalogVenue[]>;
  allFacts(): Promise<CatalogFact[]>;
}

const DAY = 86400000;
const isDue = (last: Date | undefined, now: Date, maxAgeDays: number) =>
  !last || now.getTime() - last.getTime() >= maxAgeDays * DAY;

export function createMemoryStore(): CatalogStore {
  const venues = new Map<string, CatalogVenue>();
  let facts: CatalogFact[] = [];
  const pages = new Map<string, Date>();
  return {
    async upsertVenue(v) {
      venues.set(v.id, { ...venues.get(v.id), ...v });
    },
    async addFacts(venueId, sourceUrl, fs) {
      facts = facts.filter((f) => !(f.venueId === venueId && f.sourceUrl === sourceUrl));
      for (const f of fs) facts.push({ ...f, venueId, sourceUrl });
    },
    async recordPage(url, _kind, fetchedAt) {
      pages.set(url, fetchedAt);
    },
    async pagesDue(urls, now, maxAgeDays = 2) {
      return urls.filter((u) => isDue(pages.get(u), now, maxAgeDays));
    },
    async markNotSeen(prefix, seenIds, now) {
      const ids = new Set(facts.filter((f) => f.sourceUrl.startsWith(prefix)).map((f) => f.venueId));
      const seen = new Set(seenIds);
      for (const id of ids) {
        const v = venues.get(id);
        if (!v) continue;
        if (seen.has(id)) venues.set(id, { ...v, notSeenSince: null, lastSeenAt: now.toISOString() });
        else venues.set(id, { ...v, notSeenSince: now.toISOString() });
      }
    },
    async allVenues() {
      return [...venues.values()].map((v) => ({ ...v }));
    },
    async allFacts() {
      return facts.map((f) => ({ ...f }));
    },
  };
}

function check(res: { error: { message: string } | null }, what: string) {
  if (res.error) throw new Error(`Supabase ${what} failed: ${res.error.message}`);
}

const venueRow = (v: CatalogVenue) => {
  const row: Record<string, unknown> = { id: v.id, name: v.name, lat: v.lat, lng: v.lng, sports: v.sports };
  const optional: [string, unknown][] = [
    ["address", v.address],
    ["access_type", v.accessType],
    ["indoor", v.indoor],
    ["opening_hours", v.openingHours],
    ["first_seen_at", v.firstSeenAt],
    ["last_seen_at", v.lastSeenAt],
    ["not_seen_since", v.notSeenSince],
  ];
  for (const [k, val] of optional) if (val !== undefined) row[k] = val;
  return row;
};

const venueFrom = (r: any): CatalogVenue => ({
  id: r.id,
  name: r.name,
  address: r.address,
  lat: r.lat,
  lng: r.lng,
  sports: r.sports ?? [],
  accessType: r.access_type,
  indoor: r.indoor,
  openingHours: r.opening_hours,
  firstSeenAt: r.first_seen_at,
  lastSeenAt: r.last_seen_at,
  notSeenSince: r.not_seen_since,
});

const factFrom = (r: any): CatalogFact => ({
  venueId: r.venue_id,
  field: r.field,
  value: r.value,
  quote: r.quote,
  sourceUrl: r.source_url,
  sourceName: r.source_name,
  method: r.method,
  observedAt: r.observed_at,
});

export function createSupabaseStore(client: SupabaseClient): CatalogStore {
  return {
    async upsertVenue(v) {
      check(await client.from("catalog_venues").upsert(venueRow(v), { onConflict: "id" }), "upsertVenue");
    },
    async addFacts(venueId, sourceUrl, fs) {
      check(
        await client.from("catalog_facts").delete().eq("venue_id", venueId).eq("source_url", sourceUrl),
        "addFacts delete",
      );
      if (!fs.length) return;
      const rows = fs.map((f) => ({
        venue_id: venueId,
        field: f.field,
        value: f.value,
        quote: f.quote,
        source_url: sourceUrl,
        source_name: f.sourceName,
        method: f.method,
        observed_at: f.observedAt,
      }));
      check(await client.from("catalog_facts").insert(rows), "addFacts insert");
    },
    async recordPage(url, kind, fetchedAt, status) {
      check(
        await client
          .from("catalog_pages")
          .upsert({ url, kind, last_fetched_at: fetchedAt.toISOString(), status }, { onConflict: "url" }),
        "recordPage",
      );
    },
    async pagesDue(urls, now, maxAgeDays = 2) {
      if (!urls.length) return [];
      const res: any = await client.from("catalog_pages").select("url,last_fetched_at").in("url", urls);
      check(res, "pagesDue");
      const last = new Map<string, Date>();
      for (const r of res.data ?? []) if (r.last_fetched_at) last.set(r.url, new Date(r.last_fetched_at));
      return urls.filter((u) => isDue(last.get(u), now, maxAgeDays));
    },
    async markNotSeen(prefix, seenIds, now) {
      const res: any = await client.from("catalog_facts").select("venue_id,source_url");
      check(res, "markNotSeen read");
      const ids = new Set<string>(
        (res.data ?? []).filter((r: any) => String(r.source_url).startsWith(prefix)).map((r: any) => r.venue_id),
      );
      const seen = new Set(seenIds);
      const iso = now.toISOString();
      for (const id of ids) {
        const patch = seen.has(id) ? { not_seen_since: null, last_seen_at: iso } : { not_seen_since: iso };
        check(await client.from("catalog_venues").update(patch).eq("id", id), "markNotSeen update");
      }
    },
    async allVenues() {
      const res: any = await client.from("catalog_venues").select("*");
      check(res, "allVenues");
      return (res.data ?? []).map(venueFrom);
    },
    async allFacts() {
      const res: any = await client.from("catalog_facts").select("*");
      check(res, "allFacts");
      return (res.data ?? []).map(factFrom);
    },
  };
}

export function supabaseFromEnv(
  env: Record<string, string | undefined>,
  createClientFn: (...a: any[]) => any = createClient,
): CatalogStore | null {
  if ("EXPO_PUBLIC_SUPABASE_SECRET_KEY" in env) {
    throw new Error("EXPO_PUBLIC_SUPABASE_SECRET_KEY must not exist: the secret key never goes in the app");
  }
  const secret = env.SUPABASE_SECRET_KEY;
  if (secret) {
    for (const [k, v] of Object.entries(env)) {
      if (k.startsWith("EXPO_PUBLIC_") && v === secret) {
        throw new Error(`${k} contains the Supabase secret key`);
      }
    }
  }
  const url = env.SUPABASE_URL ?? env.EXPO_PUBLIC_SUPABASE_URL;
  if (!secret || !url) return null;
  return createSupabaseStore(
    createClientFn(url, secret, { auth: { persistSession: false, autoRefreshToken: false } }),
  );
}

export async function toVenuesJson(store: CatalogStore, generatedAt: string, model: string) {
  const [venues, facts] = await Promise.all([store.allVenues(), store.allFacts()]);
  const hidden = ["firstSeenAt", "lastSeenAt", "notSeenSince"];
  return {
    generatedAt,
    model,
    venues: venues.map((v) => {
      const vf = facts.filter((f) => f.venueId === v.id);
      const sources: { url: string; name: string }[] = [];
      for (const f of vf) {
        if (!sources.some((s) => s.url === f.sourceUrl)) sources.push({ url: f.sourceUrl, name: f.sourceName });
      }
      const out: Record<string, unknown> = {};
      for (const [k, val] of Object.entries(v)) {
        if (val !== null && val !== undefined && !hidden.includes(k)) out[k] = val;
      }
      return {
        ...out,
        facts: vf.map(({ venueId: _id, ...f }) => f),
        events: [] as unknown[],
        sources,
      };
    }),
  };
}

export async function importVenuesJson(store: CatalogStore, json: any): Promise<void> {
  const at: string = json.generatedAt ?? new Date().toISOString();
  for (const v of json.venues ?? []) {
    const { facts, events: _e, sources: _s, ...venue } = v;
    await store.upsertVenue(venue as CatalogVenue);
    const byUrl = new Map<string, NewFact[]>();
    for (const f of facts ?? []) {
      const list = byUrl.get(f.sourceUrl) ?? [];
      list.push({
        field: f.field,
        value: f.value,
        quote: f.quote,
        sourceUrl: f.sourceUrl,
        sourceName: f.sourceName,
        method: f.method ?? "ai",
        observedAt: f.observedAt ?? at,
      });
      byUrl.set(f.sourceUrl, list);
    }
    for (const [url, list] of byUrl) await store.addFacts(v.id, url, list);
  }
}
