// Ingest: fetch source pages, extract venue facts (AI, limited) and feed events (no AI), write a seed JSON.
import * as fs from "fs";
import * as path from "path";

import { extractFromText } from "../src/ai/extract";
import type { VenueExtraction } from "../src/ai/extraction";
import { htmlToText, parseIcal, parseRss } from "../src/ai/sourceText";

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

async function main(): Promise<void> {
  loadEnv();
  const sources: Source[] = JSON.parse(fs.readFileSync(path.join(__dirname, "sources.json"), "utf8"));
  let aiLeft = aiLimit(process.argv.slice(2), process.env);
  const key = FIXTURES ? "fixture" : process.env.EXPO_PUBLIC_GEMINI_API_KEY;
  if (aiLeft > 0 && !key) {
    console.warn("No EXPO_PUBLIC_GEMINI_API_KEY: AI extraction skipped.");
    aiLeft = 0;
  }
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
    if (aiLeft <= 0) break;
    const page = s.pages[i];
    if (blocked.has(page.url)) continue;
    const out = outs.get(s.id) as Out;
    let raw: string;
    try {
      raw = await fetchPage(s, i);
    } catch (e) {
      console.warn(`AI extraction failed for ${page.url}: ${e instanceof Error ? e.message : String(e)}`);
      aiLeft--;
      continue;
    }
    aiLeft--;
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

  const target = process.env.INGEST_OUT || path.join(ROOT, "src", "db", "seed", "ai", "venues.json");
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const result = { generatedAt: new Date().toISOString(), model: MODEL, venues: [...outs.values()] };
  fs.writeFileSync(target, JSON.stringify(result, null, 2));
  console.log(`Wrote ${result.venues.length} venues to ${target}`);
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  });
}
