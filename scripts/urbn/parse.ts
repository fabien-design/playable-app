import { htmlToText } from "@/ai/sourceText";
import type { SportKey } from "@/domain/catalog";

const BASE = "https://urbnparks.com/boston/";

export type Amenity = { label: string; count: number | null };
export type ParkPage = {
  name: string;
  neighborhood: string | null;
  sizeLabel: string | null;
  terrain: string | null;
  transportation: string | null;
  hoursText: string | null;
  restrooms: "yes" | "no" | null;
  lights: "yes" | "no" | null;
  lightsDetail: string | null;
  amenities: Amenity[];
  sports: SportKey[];
  lines: string[];
};
export type ParkFact = {
  field: "lighting" | "toilets";
  value: "yes" | "no";
  quote: string;
  sourceUrl: string;
  sourceName: "urbnparks.com";
  method: "parser";
};

export function parseParkList(html: string): string[] {
  const out = new Set<string>();
  const re = /href=["'](?:https?:\/\/(?:www\.)?urbnparks\.com)?\/boston\/([a-z0-9-]+)\/?(?:[?#][^"']*)?["']/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) out.add(`${BASE}${m[1].toLowerCase()}/`);
  return [...out];
}

const SPORT_RULES: [RegExp, SportKey][] = [
  [/^Basketball Courts?/i, "basketball"],
  [/^Tennis Courts?/i, "tennis"],
  [/^Pickleball/i, "pickleball"],
  [/^(Soccer|Football) Fields?/i, "soccer"],
  [/^Volleyball/i, "volleyball"],
  [/^(Track & Field|Running Track)/i, "running"],
  [/^(Pool|Swimming)/i, "swimming"],
  [/^Skateboard Parks?/i, "skateboarding"],
  [/^Outdoor Fitness Equipment/i, "fitness"],
];

const NOISE = /(googletag|window\.|function\s*\(|advertisement|\bvar\s|\{|\}|;\s*$)/i;

function yesNo(v: string | undefined): "yes" | "no" | null {
  if (!v) return null;
  if (/^yes/i.test(v)) return "yes";
  if (/^no\b/i.test(v)) return "no";
  return null;
}

export function parseParkPage(html: string, _url: string): ParkPage | null {
  const text = htmlToText(html);
  const all = text.split("\n");
  const bi = all.findIndex((l) => l === "Basic Info");
  if (bi < 0) return null;
  const h1 = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
  const h1Text = h1 ? htmlToText(h1[1]).replace(/\n/g, " ").trim() : "";
  const ni = h1Text ? all.findIndex((l) => l === h1Text) : -1;
  const name = h1Text || (all[0] ?? "");
  const neighborhood = ni >= 0 && ni + 1 < bi ? all[ni + 1] : null;

  const lines: string[] = [];
  const kv: Record<string, string> = {};
  let i = bi + 1;
  for (; i < all.length; i++) {
    const l = all[i];
    if (/^Park Amenities$/i.test(l)) break;
    const m = /^([A-Za-z][A-Za-z ]*?):\s*(.*)$/.exec(l);
    if (!m) {
      if (lines.length > 0) break;
      continue;
    }
    lines.push(l);
    if (!(m[1] in kv)) kv[m[1]] = m[2];
  }
  const amenities: Amenity[] = [];
  const sports: SportKey[] = [];
  const ai = all.findIndex((l, idx) => idx > bi && /^Park Amenities$/i.test(l));
  if (ai >= 0) {
    for (let j = ai + 1; j < all.length; j++) {
      const l = all[j];
      if (l.length > 60 || NOISE.test(l) || /:/.test(l)) break;
      const m = /^(.*?)\s*\((\d+)\)\s*$/.exec(l);
      const a: Amenity = m ? { label: m[1], count: Number(m[2]) } : { label: l, count: null };
      amenities.push(a);
      const rule = SPORT_RULES.find(([re]) => re.test(a.label));
      if (rule && !sports.includes(rule[1])) sports.push(rule[1]);
    }
  }
  const lightsRaw = kv["Lights"];
  const detail = lightsRaw ? /^yes,\s*(.+)$/i.exec(lightsRaw) : null;
  return {
    name,
    neighborhood,
    sizeLabel: kv["Size"] ?? kv["Park Size"] ?? null,
    terrain: kv["Terrain"] ?? null,
    transportation: kv["Transportation"] ?? null,
    hoursText: kv["Hours"] ?? null,
    restrooms: yesNo(kv["Restrooms"]),
    lights: yesNo(lightsRaw),
    lightsDetail: detail ? detail[1].trim() : null,
    amenities,
    sports,
    lines,
  };
}

export function toFacts(page: ParkPage, url: string): ParkFact[] {
  const facts: ParkFact[] = [];
  const base = { sourceUrl: url, sourceName: "urbnparks.com", method: "parser" } as const;
  const lightsLine = page.lines.find((l) => /^Lights:/i.test(l));
  if (page.lights && lightsLine)
    facts.push({ field: "lighting", value: page.lights, quote: lightsLine, ...base });
  const rrLine = page.lines.find((l) => /^Restrooms:/i.test(l));
  if (page.restrooms === "no" && rrLine)
    facts.push({ field: "toilets", value: "no", quote: rrLine, ...base });
  return facts;
}

export function openingHoursFrom(hoursText: string | null): string | null {
  if (!hoursText) return null;
  return /^24\s*hours?$/i.test(hoursText.trim()) ? "24/7" : null;
}
