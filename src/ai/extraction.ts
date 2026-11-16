import { PICTOGRAM_KEYS, SPORT_KEYS, type FieldKey, type SportKey } from "@/domain/catalog";
import { parseHours } from "@/domain/hours";

export type VenueExtraction = {
  venues: {
    name: string;
    address?: string;
    lat?: number;
    lng?: number;
    sports: SportKey[];
    accessType?: "public" | "booking" | "members";
    indoor?: boolean;
    surfaceLabel?: string;
    openingHours?: string;
    facts: { field: FieldKey; value: "yes" | "partial" | "no"; confidence: number; quote: string }[];
    events: { title: string; startsAt: string; sport?: SportKey; url?: string; organizer?: string }[];
  }[];
};

type V = VenueExtraction["venues"][number];

const FIELD_KEYS: string[] = [...PICTOGRAM_KEYS, "hours"];

export function buildExtractionPrompt(): string {
  return [
    "Extract sports venues, accessibility facts and events from the source text. Reply with JSON only: { venues: [...] }.",
    "List EVERY venue named on the page, with one entry per venue, even when it has no facts. Never skip a venue and never merge two venues.",
    "Each venue: name, address, lat, lng, sports, accessType (public|booking|members), indoor, surfaceLabel, openingHours (OpenStreetMap format), facts, events.",
    `Allowed fact field keys: ${FIELD_KEYS.join(", ")}.`,
    `Allowed sport keys: ${SPORT_KEYS.join(", ")}.`,
    "Opening-hours rules must be separated by \"; \" (semicolon and space), never by commas.",
    "Quote facts verbatim, for example lighting is yes from 'Lighted' and no from 'No Lighting'.",
    "Each fact: { field, value: yes|partial|no, confidence 0..1, quote }.",
    "The quote must be copied verbatim from the source text. Facts without a verbatim quote are discarded.",
    "Never infer accessibility without an explicit statement in the source. If the source is silent, omit the fact.",
    "Each event: { title, startsAt (ISO 8601), sport, url, organizer }.",
  ].join("\n");
}

const norm = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();
const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string | undefined =>
  typeof v === "string" && v.trim() ? v.trim() : undefined;
const num = (v: unknown): number | undefined =>
  typeof v === "number" && Number.isFinite(v) ? v : undefined;
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const isSport = (s: unknown): s is SportKey =>
  typeof s === "string" && (SPORT_KEYS as readonly string[]).includes(s);

export function parseExtraction(raw: unknown, sourceText: string): VenueExtraction {
  const out: VenueExtraction = { venues: [] };
  if (!isObj(raw)) return out;
  const src = norm(typeof sourceText === "string" ? sourceText : "");
  for (const v of arr(raw.venues)) {
    if (!isObj(v)) continue;
    const name = str(v.name);
    if (!name) continue;
    const facts: V["facts"] = [];
    for (const f of arr(v.facts)) {
      if (!isObj(f)) continue;
      const field = f.field;
      const value = f.value;
      const quote = str(f.quote);
      const conf = num(f.confidence);
      if (typeof field !== "string" || !FIELD_KEYS.includes(field)) continue;
      if (value !== "yes" && value !== "partial" && value !== "no") continue;
      if (!quote || conf === undefined || !src.includes(norm(quote))) continue;
      facts.push({ field: field as FieldKey, value, confidence: Math.min(1, Math.max(0, conf)), quote });
    }
    const events: V["events"] = [];
    for (const e of arr(v.events)) {
      if (!isObj(e)) continue;
      const title = str(e.title);
      const startsAt = str(e.startsAt);
      if (!title || !startsAt || !/^\d{4}-\d{2}-\d{2}T/.test(startsAt) || isNaN(Date.parse(startsAt))) continue;
      const ev: V["events"][number] = { title, startsAt };
      if (isSport(e.sport)) ev.sport = e.sport;
      const url = str(e.url);
      if (url) ev.url = url;
      const organizer = str(e.organizer);
      if (organizer) ev.organizer = organizer;
      events.push(ev);
    }
    const venue: V = { name, sports: arr(v.sports).filter(isSport), facts, events };
    const address = str(v.address);
    if (address) venue.address = address;
    const lat = num(v.lat);
    const lng = num(v.lng);
    if (lat !== undefined && lng !== undefined) {
      venue.lat = lat;
      venue.lng = lng;
    }
    if (v.accessType === "public" || v.accessType === "booking" || v.accessType === "members") {
      venue.accessType = v.accessType;
    }
    if (typeof v.indoor === "boolean") venue.indoor = v.indoor;
    const surface = str(v.surfaceLabel);
    if (surface) venue.surfaceLabel = surface;
    const ohRaw = str(v.openingHours);
    const oh = ohRaw?.replace(/,\s+(?=(?:Mo|Tu|We|Th|Fr|Sa|Su))/g, "; ");
    if (oh && parseHours(oh).kind !== "unknown") venue.openingHours = oh;
    out.venues.push(venue);
  }
  return out;
}
