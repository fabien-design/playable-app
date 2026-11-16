// Ingest: fetch source pages, extract venue facts (AI, limited) and feed events (no AI), write a seed JSON.
import * as fs from "fs";
import * as path from "path";

import { extractFromText } from "../src/ai/extract";
import type { VenueExtraction } from "../src/ai/extraction";
import { htmlToText, parseIcal, parseRss } from "../src/ai/sourceText";
import { geocodeAddress } from "../src/data/geocode";
import { geocodeQueue } from "./catalog/geocodeQueue";
import { findMatch, parkQuery, slugId } from "./catalog/match";
import {
  createMemoryStore,
  importVenuesJson,
  supabaseFromEnv,
  toVenuesJson,
  type CatalogStore,
  type NewFact,
} from "./catalog/store";
import { crossCheck } from "./urbn/crossCheck";
import { openingHoursFrom, parseParkList, parseParkPage, toFacts } from "./urbn/parse";

const ROOT = path.resolve(__dirname, "..");
const UA = "PlayableDemoBot/1.0 (education project)";
const FIXTURES = process.env.INGEST_FIXTURES === "1";
const MODEL = process.env.EXPO_PUBLIC_GEMINI_MODEL || "gemini-2.5-flash";

type Page = { url: string; kind: "html" | "rss" | "ical"; name: string; ai?: boolean };
type Source = { id: string; name: string; address: string; lat: number; lng: number; sports: string[]; pages: Page[] };
type Fact = { field: string; value: string; confidence: number; quote: string; sourceUrl: string; sourceName: string };
type Ev = { title: string; startsAt: string; url?: string; sourceName: string; sport?: string; organizer?: string };
type Out = Omit<Source, "pages"> & {
  accessType?: string;
  indoor?: boolean;
  surfaceLabel?: string;
  openingHours?: string;
  facts: Fact[];
  events: Ev[];
  sources: { url: string; name: string }[];
};
type FeedItem = { title: string; startsAt: string; url?: string; text: string; sourceName: string };

function loadEnv(): void {
  const file = path.join(ROOT, ".env");
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

export function aiLimit(argv: string[], env: NodeJS.ProcessEnv): number {
  const i = argv.indexOf("--ai-limit");
  const raw = i >= 0 ? argv[i + 1] : env.INGEST_AI_LIMIT;
  const n = Number(raw ?? 1);
  return Number.isInteger(n) && n >= 0 ? n : 1;
}

export function aiLimitFrom(argv: string[], env: NodeJS.ProcessEnv): number {
  const i = argv.indexOf("--ai-limit");
  const raw = i >= 0 ? argv[i + 1] : env.INGEST_AI_LIMIT;
  const n = Number(raw ?? 30);
  return raw !== undefined && Number.isInteger(n) && n >= 0 ? n : 30;
}

export function pageArgs(argv: string[]): string[] {
  const out: string[] = [];
  argv.forEach((a, i) => {
    if (a === "--page" && argv[i + 1] !== undefined) out.push(argv[i + 1]);
  });
  return out;
}

export type AiGate = { wait: () => Promise<void> };

export function makeAiGate(o: {
  minGapMs?: number;
  limit: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}): AiGate & { used: () => number } {
  const minGap = o.minGapMs ?? 4500;
  const sleep = o.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const now = o.now ?? Date.now;
  let count = 0;
  let last: number | null = null;
  return {
    used: () => count,
    async wait() {
      if (count >= o.limit) throw new Error("ai-limit reached");
      if (last !== null) {
        const gap = last + minGap - now();
        if (gap > 0) await sleep(gap);
      }
      last = now();
      count++;
    },
  };
}

const hostOf = (u: string): string => {
  try {
    return new URL(u).hostname;
  } catch {
    return u;
  }
};

export type ListSummary = { venues: number; created: string[]; enriched: string[]; notFound: string[] };
export type ListDeps = {
  store: CatalogStore;
  fetchPage: (url: string) => Promise<string>;
  extract: (text: string, ctx: { sourceUrl: string; sourceName: string }) => Promise<VenueExtraction>;
  geocode: (q: string) => Promise<{ lat: number; lng: number; label?: string } | null>;
  now: Date;
  aiGate: AiGate;
};

export async function runListPage(url: string, deps: ListDeps): Promise<ListSummary> {
  const { store, now } = deps;
  const host = hostOf(url);
  const sum: ListSummary = { venues: 0, created: [], enriched: [], notFound: [] };
  const html = await deps.fetchPage(url);
  const text = htmlToText(html);
  await deps.aiGate.wait();
  const ex = await deps.extract(text, { sourceUrl: url, sourceName: host });
  for (const v of ex.venues) {
    sum.venues++;
    const venues = await store.allVenues();
    const match = findMatch({ name: v.name }, venues);
    let venueId: string;
    if (match) {
      venueId = match.id;
      const sports = [...new Set([...(match.sports ?? []), ...(v.sports ?? [])])];
      await store.upsertVenue({ ...match, sports });
      sum.enriched.push(venueId);
    } else {
      let hit: { lat: number; lng: number; label?: string } | null = null;
      if (v.address) hit = await deps.geocode(v.address);
      if (!hit) hit = await deps.geocode(parkQuery(v.name));
      if (!hit) {
        sum.notFound.push(v.name);
        continue;
      }
      venueId = slugId(v.name);
      const address = hit.label && hit.label.trim() ? hit.label : v.address || "Boston, MA";
      await store.upsertVenue({
        id: venueId,
        name: v.name,
        address,
        lat: hit.lat,
        lng: hit.lng,
        sports: v.sports ?? [],
        firstSeenAt: now.toISOString(),
      });
      sum.created.push(venueId);
    }
    const facts: NewFact[] = v.facts.map((f) => ({
      field: f.field,
      value: f.value as NewFact["value"],
      quote: f.quote,
      sourceUrl: url,
      sourceName: host,
      method: "ai",
      observedAt: now.toISOString(),
    }));
    await store.addFacts(venueId, url, facts);
  }
  await store.recordPage(url, "list", now, 200);
  return sum;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const EXT = { html: "html", rss: "xml", ical: "ics" } as const;

let lastRequest = 0;
async function fetchPage(venue: Source, index: number): Promise<string> {
  const page = venue.pages[index];
  if (FIXTURES) {
    return fs.readFileSync(path.join(__dirname, "fixtures", "pages", venue.id, `${index}.${EXT[page.kind]}`), "utf8");
  }
  const delay = lastRequest + 1000 - Date.now();
  if (delay > 0) await wait(delay);
  lastRequest = Date.now();
  const res = await fetch(page.url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

function fixtureFetch(venueId: string, index: number): typeof fetch {
  return (async () => {
    const answer = fs.readFileSync(path.join(__dirname, "fixtures", "answers", `${venueId}-${index}.json`), "utf8");
    const body = { candidates: [{ content: { parts: [{ text: answer }] } }] };
    return new Response(JSON.stringify(body), { status: 200 });
  }) as typeof fetch;
}

export function feedItems(kind: Page["kind"], text: string, sourceName: string): FeedItem[] {
  if (kind === "rss") {
    return parseRss(text)
      .filter((e) => e.date)
      .map((e) => ({ title: e.title, startsAt: e.date as string, url: e.link || undefined, text: `${e.title} ${e.description}`, sourceName }));
  }
  const descs = icalDescriptions(text);
  return parseIcal(text)
    .map((e, i) => ({ e, d: descs[i] ?? "" }))
    .filter(({ e }) => e.start)
    .map(({ e, d }) => ({ title: e.summary, startsAt: e.start, url: e.url || undefined, text: `${e.summary} ${e.location} ${d}`, sourceName }));
}

/** DESCRIPTION of each VEVENT, in file order (same order as parseIcal). */
export function icalDescriptions(text: string): string[] {
  const lines = text.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
  const out: string[] = [];
  let cur: string | null = null;
  for (const line of lines) {
    if (/^BEGIN:VEVENT/i.test(line)) cur = "";
    else if (/^END:VEVENT/i.test(line)) {
      if (cur !== null) out.push(cur);
      cur = null;
    } else if (cur !== null) {
      const i = line.indexOf(":");
      if (i < 0) continue;
      if (line.slice(0, i).split(";")[0].toUpperCase() === "DESCRIPTION") {
        cur = line.slice(i + 1).replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1").trim();
      }
    }
  }
  return out;
}

export function matchVenue(venues: Source[], itemText: string): Source | undefined {
  const t = itemText.toLowerCase();
  return venues.find((v) => t.includes(v.name.toLowerCase()) || t.includes(v.address.split(",")[0].toLowerCase()));
}

export function mergeFacts(out: Out, ex: VenueExtraction, page: Page): void {
  const v = ex.venues[0];
  if (!v) return;
  for (const f of v.facts) out.facts.push({ ...f, sourceUrl: page.url, sourceName: page.name });
  if (v.accessType) out.accessType = v.accessType;
  if (v.indoor !== undefined) out.indoor = v.indoor;
  if (v.surfaceLabel) out.surfaceLabel = v.surfaceLabel;
  if (v.openingHours) out.openingHours = v.openingHours;
}

export type CrawlSummary = {
  read: number;
  skippedFresh: number;
  created: string[];
  enriched: string[];
  notFound: string[];
  other: number;
  aiPages?: number;
  agree?: number;
  disagree?: number;
};

export type CrawlDeps = {
  store: CatalogStore;
  now: Date;
  sleep: (ms: number) => Promise<void>;
  fetchPage: (url: string) => Promise<string>;
  geocode: (q: string) => Promise<{ lat: number; lng: number; label?: string } | null>;
  maxAgeDays?: number;
  limit?: number;
  extract?: ListDeps["extract"];
  aiGate?: AiGate;
};

// List pages read by AI (sources.json only accepts per-venue entries on allowed hosts).
const LIST_PAGES = [
  { url: "https://outdoors.cometoboston.com/free-tennis-courst-in-boston", name: "Come To Boston: free tennis courts", list: true },
];

const URBN_LIST = "https://urbnparks.com/boston/basketball-parks-boston/";

export async function runUrbnCrawl(deps: CrawlDeps): Promise<CrawlSummary> {
  const { store, now } = deps;
  const sum: CrawlSummary = { read: 0, skippedFresh: 0, created: [], enriched: [], notFound: [], other: 0 };
  let listHtml: string;
  try {
    listHtml = await deps.fetchPage(URBN_LIST);
  } catch (e) {
    console.warn(`urbnparks list failed: ${e instanceof Error ? e.message : String(e)}`);
    return sum;
  }
  await store.recordPage(URBN_LIST, "list", now, 200);
  const links = parseParkList(listHtml);
  const due = await store.pagesDue(links, now, deps.maxAgeDays ?? 2);
  sum.skippedFresh = links.length - due.length;
  const todo = deps.limit !== undefined ? due.slice(0, deps.limit) : due;
  const seen: string[] = [];
  const known = await store.allFacts();
  for (const url of links) {
    if (todo.includes(url)) continue;
    const f = known.find((x) => x.sourceUrl === url);
    if (f) seen.push(f.venueId);
  }
  let first = true;
  let aiOn = Boolean(deps.extract && deps.aiGate);
  sum.aiPages = 0;
  sum.agree = 0;
  sum.disagree = 0;
  for (const url of todo) {
    if (!first) await deps.sleep(1000);
    first = false;
    let html: string;
    try {
      html = await deps.fetchPage(url);
    } catch (e) {
      console.warn(`skip ${url}: ${e instanceof Error ? e.message : String(e)}`);
      continue;
    }
    sum.read++;
    const page = parseParkPage(html, url);
    if (!page) {
      sum.other++;
      await store.recordPage(url, "other", now, 200);
      continue;
    }
    const venues = await store.allVenues();
    const match = findMatch({ name: page.name }, venues);
    const hours = openingHoursFrom(page.hoursText);
    let venueId: string;
    if (match) {
      venueId = match.id;
      const sports = [...new Set([...(match.sports ?? []), ...page.sports])];
      await store.upsertVenue({ ...match, sports, ...(hours && !match.openingHours ? { openingHours: hours } : {}) });
      sum.enriched.push(venueId);
    } else {
      const q = parkQuery(page.name, page.neighborhood);
      const [hit] = await geocodeQueue([q], deps.geocode, { sleep: deps.sleep });
      if (!hit) {
        sum.notFound.push(page.name);
        await store.recordPage(url, "park", now, 200);
        continue;
      }
      venueId = slugId(page.name);
      const hood = (page.neighborhood ?? "").replace(/boston/gi, "").replace(/^[\s,.-]+|[\s,.-]+$/g, "").trim();
      const label = (hit as { label?: string }).label;
      const address = label && label.trim() ? label : hood ? `${hood}, Boston, MA` : "Boston, MA";
      await store.upsertVenue({
        id: venueId,
        name: page.name,
        address,
        lat: hit.lat,
        lng: hit.lng,
        sports: page.sports,
        ...(hours ? { openingHours: hours } : {}),
        firstSeenAt: now.toISOString(),
      });
      sum.created.push(venueId);
    }
    seen.push(venueId);
    let facts: NewFact[] = toFacts(page, url).map((f) => ({ ...f, observedAt: now.toISOString() }));
    if (aiOn && deps.extract && deps.aiGate) {
      try {
        await deps.aiGate.wait();
        const ex = await deps.extract(htmlToText(html), { sourceUrl: url, sourceName: hostOf(url) });
        sum.aiPages = (sum.aiPages ?? 0) + 1;
        const aiFacts: NewFact[] = ex.venues.flatMap((v) =>
          v.facts.map((f) => ({
            field: f.field,
            value: f.value as NewFact["value"],
            quote: f.quote,
            sourceUrl: url,
            sourceName: hostOf(url),
            method: "ai" as const,
            observedAt: now.toISOString(),
          })),
        );
        const cc = crossCheck(aiFacts as never[], facts as never[]);
        facts = cc.facts as unknown as NewFact[];
        sum.agree = (sum.agree ?? 0) + cc.summary.agree;
        sum.disagree = (sum.disagree ?? 0) + cc.summary.disagree;
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        if (/ai-limit reached/.test(msg)) aiOn = false;
        else console.warn(`AI read failed for ${url}: ${msg}`);
      }
    }
    await store.addFacts(venueId, url, facts);
    await store.recordPage(url, "park", now, 200);
  }
  await store.markNotSeen("https://urbnparks.com/", seen, now);
  return sum;
}

export async function exportOffline(store: CatalogStore, outFile: string, generatedAt: string): Promise<void> {
  const json = await toVenuesJson(store, generatedAt, MODEL);
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(json, null, 2));
}

export async function pickStore(
  env: Record<string, string | undefined>,
): Promise<{ store: CatalogStore; mode: "supabase" | "offline" }> {
  const seed = path.join(ROOT, "src", "db", "seed", "ai", "venues.json");
  // Fixture runs never reach Supabase, whatever the env holds.
  const sb = env.INGEST_FIXTURES === "1" ? null : supabaseFromEnv(env);
  if (sb) {
    if ((await sb.allVenues()).length === 0 && fs.existsSync(seed)) {
      await importVenuesJson(sb, JSON.parse(fs.readFileSync(seed, "utf8")));
      console.log(`bootstrapped Supabase from venues.json (${(await sb.allVenues()).length} venues)`);
    }
    return { store: sb, mode: "supabase" };
  }
  const store = createMemoryStore();
  if (fs.existsSync(seed)) await importVenuesJson(store, JSON.parse(fs.readFileSync(seed, "utf8")));
  return { store, mode: "offline" };
}

function flagNumber(argv: string[], name: string, fallback?: number): number | undefined {
  const i = argv.indexOf(name);
  if (i < 0) return fallback;
  const n = Number(argv[i + 1]);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function urbnFixture(url: string): string {
  const dir = path.join(__dirname, "fixtures", "urbn");
  if (url === URBN_LIST) return fs.readFileSync(path.join(dir, "list.html"), "utf8");
  const slug = url.replace(/\/+$/, "").split("/").pop() ?? "";
  for (const c of [slug, slug.replace(/-park$/, "")]) {
    const f = path.join(dir, `${c}.html`);
    if (fs.existsSync(f)) return fs.readFileSync(f, "utf8");
  }
  return "<html><body></body></html>";
}

async function realFetch(url: string): Promise<string> {
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

async function main(): Promise<void> {
  loadEnv();
  const argv = process.argv.slice(2);
  const picked = FIXTURES ? { store: createMemoryStore(), mode: "offline" as const } : await pickStore(process.env);
  const { store, mode } = picked;

  console.log(
    FIXTURES ? "offline: fixtures" : mode === "supabase" ? "mode: supabase" : "offline: Supabase not configured",
  );
  const sources: Source[] = JSON.parse(fs.readFileSync(path.join(__dirname, "sources.json"), "utf8"));
  let limit = aiLimitFrom(argv, process.env);
  const key = FIXTURES ? "fixture" : process.env.EXPO_PUBLIC_GEMINI_API_KEY;
  if (limit > 0 && !key) {
    console.warn("No EXPO_PUBLIC_GEMINI_API_KEY: AI extraction skipped.");
    limit = 0;
  }
  const gate = makeAiGate({ limit, minGapMs: FIXTURES ? 0 : 4500 });
  const outs = new Map<string, Out>();
  for (const s of sources) {
    const { pages, ...rest } = s;
    outs.set(s.id, { ...rest, facts: [], events: [], sources: [] });
  }
  const items: FeedItem[] = [];
  const blocked = new Set<string>();

  for (const s of sources) {
    const out = outs.get(s.id) as Out;
    for (let i = 0; i < s.pages.length; i++) {
      const page = s.pages[i];
      let raw: string;
      try {
        raw = await fetchPage(s, i);
      } catch (e) {
        console.warn(`skip ${page.url}: ${e instanceof Error ? e.message : String(e)}`);
        continue;
      }
      out.sources.push({ url: page.url, name: page.name });
      if (page.kind === "html" && htmlToText(raw).length < 200) {
        console.warn(`blocked or empty page, skipped: ${page.url}`);
        blocked.add(page.url);
        continue;
      }
      if (page.kind !== "html") {
        items.push(...feedItems(page.kind, raw, page.name));
      }
    }
  }

  const firstVenue = sources[0];
  const firstHtml = firstVenue ? firstVenue.pages.findIndex((p) => p.kind === "html") : -1;
  const targets: { s: Source; i: number }[] = [];
  for (const s of sources) s.pages.forEach((p, i) => { if (p.ai) targets.push({ s, i }); });
  if (firstHtml >= 0 && !targets.some((t) => t.s === firstVenue && t.i === firstHtml)) targets.push({ s: firstVenue, i: firstHtml });
  for (const { s, i } of targets) {
    try {
      await gate.wait();
    } catch {
      break;
    }
    const page = s.pages[i];
    if (blocked.has(page.url)) continue;
    const out = outs.get(s.id) as Out;
    let raw: string;
    try {
      raw = await fetchPage(s, i);
    } catch (e) {
      console.warn(`AI extraction failed for ${page.url}: ${e instanceof Error ? e.message : String(e)}`);
      continue;
    }
    try {
      const deps = FIXTURES ? { fetch: fixtureFetch(s.id, i), apiKey: "fixture" } : { apiKey: key };
      const ex = await extractFromText(htmlToText(raw), { sourceUrl: page.url, sourceName: page.name, venueHint: s.name }, deps);
      mergeFacts(out, ex, page);
    } catch (e) {
      console.warn(`AI extraction failed for ${page.url}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  for (const it of items) {
    const v = matchVenue(sources, it.text);
    if (v) (outs.get(v.id) as Out).events.push({ title: it.title, startsAt: it.startsAt, url: it.url, sourceName: it.sourceName });
  }

  for (const o of outs.values()) {
    const { facts, events: _e, sources: _s, ...venue } = o;
    await store.upsertVenue(venue as never);
    const byUrl = new Map<string, NewFact[]>();
    const at = new Date().toISOString();
    for (const f of facts) {
      const list = byUrl.get(f.sourceUrl) ?? [];
      list.push({
        field: f.field,
        value: f.value as NewFact["value"],
        quote: f.quote,
        sourceUrl: f.sourceUrl,
        sourceName: f.sourceName,
        method: "ai",
        observedAt: at,
      });
      byUrl.set(f.sourceUrl, list);
    }
    for (const [url, list] of byUrl) await store.addFacts(o.id, url, list);
  }

  if (FIXTURES && process.env.INGEST_URBN !== "1") {
    const target = process.env.INGEST_OUT || path.join(ROOT, "src", "db", "seed", "ai", "venues.json");
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const legacy = { generatedAt: new Date().toISOString(), model: MODEL, venues: [...outs.values()] };
    fs.writeFileSync(target, JSON.stringify(legacy, null, 2));
    console.log(`Wrote ${legacy.venues.length} venues to ${target}`);
    return;
  }
  const extract: ListDeps["extract"] | undefined = key && !FIXTURES
    ? (text, ctx) => extractFromText(text, ctx, { apiKey: key })
    : undefined;
  const crawlFetch = async (url: string) => (FIXTURES ? urbnFixture(url) : realFetch(url));
  const crawlGeocode: ListDeps["geocode"] = async (q) => {
    if (FIXTURES) return { lat: 42.3601, lng: -71.0589 };
    const hit = await geocodeAddress(q);
    return hit ? { lat: hit.lat, lng: hit.lng, label: hit.label } : null;
  };
  if (extract && !FIXTURES) {
    const listUrls = [...new Set([...pageArgs(argv), ...LIST_PAGES.map((l) => l.url)])];
    for (const url of listUrls) {
      try {
        const r = await runListPage(url, {
          store,
          now: new Date(),
          fetchPage: crawlFetch,
          extract,
          geocode: crawlGeocode,
          aiGate: gate,
        });
        console.log(
          `list ${url}: ${r.venues} venues, new ${r.created.length}, enriched ${r.enriched.length}, not found ${r.notFound.length}`,
        );
      } catch (e) {
        console.warn(`list failed ${url}: ${e instanceof Error ? e.message : String(e)}`);
        if (/ai-limit reached/.test(e instanceof Error ? e.message : "")) break;
      }
    }
  }
  const summary = await runUrbnCrawl({
    extract,
    aiGate: extract ? gate : undefined,
    store,
    now: new Date(),
    sleep: async (ms) => {
      if (!FIXTURES) await wait(ms);
    },
    fetchPage: async (url) => (FIXTURES ? urbnFixture(url) : realFetch(url)),
    geocode: async (q) => {
      if (FIXTURES) return { lat: 42.3601, lng: -71.0589 };
      const hit = await geocodeAddress(q);
      return hit ? { lat: hit.lat, lng: hit.lng, label: hit.label } : null;
    },
    maxAgeDays: flagNumber(argv, "--max-age-days", 2),
    limit: flagNumber(argv, "--limit"),
  });
  console.log(`read: ${summary.read}`);
  console.log(`AI pages used: ${gate.used()}`);
  console.log(`AI vs parser: agree ${summary.agree ?? 0}, disagree ${summary.disagree ?? 0}`);
  console.log(`skipped (fresh): ${summary.skippedFresh}`);
  console.log(`new: ${summary.created.length}`);
  console.log(`enriched: ${summary.enriched.length}`);
  console.log(`not found: ${summary.notFound.length}${summary.notFound.length ? ` (${summary.notFound.join(", ")})` : ""}`);

  const target = process.env.INGEST_OUT || path.join(ROOT, "src", "db", "seed", "ai", "venues.json");
  await exportOffline(store, target, new Date().toISOString());
  console.log(`Wrote catalog to ${target}`);
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  });
}
