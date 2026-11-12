// Search requirements and the helpers around them (docs/DATA.md, "Search"). Pure.
import { getPictogram, getSport, type PictogramKey, type SportKey } from "./catalog";
import type { LatLng } from "./distance";
import { formatTime } from "./hours";
import { addDaysNY, nyParts, nyToUtc } from "./time";

export const DAYS = ["today", "tomorrow", "mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export type Day = (typeof DAYS)[number];
export type Near = "me" | "home" | "work";

/** What a search sentence asks for. The AI and the rule-based parser both produce this. */
export type SearchFilters = {
  sports: SportKey[];
  lit?: boolean;
  openNow?: boolean;
  day?: Day;
  /** "HH:MM", 24 h */
  openAfter?: string;
  accessibility: PictogramKey[];
  near?: Near;
  nearPlace?: string;
  maxDistanceMi?: number;
  freeOnly?: boolean;
  indoor?: boolean;
  wantsGroup?: boolean;
  beginnerFriendly?: boolean;
  adaptive?: boolean;
};

export const EMPTY_FILTERS: SearchFilters = { sports: [], accessibility: [] };

/** "wheelchair accessible" → these pictograms. */
export const WHEELCHAIR_ACCESSIBLE: PictogramKey[] = ["path", "entrance", "surface"];

/** A bare "court" with no sport. */
export const COURT_SPORTS: SportKey[] = ["basketball", "tennis"];

// ---- Gazetteer: about 30 Boston-area neighborhoods (approximate centers). ----

export const GAZETTEER: { name: string; aliases?: string[]; at: LatLng }[] = [
  { name: "Downtown", aliases: ["downtown boston", "boston"], at: { lat: 42.3555, lng: -71.0605 } },
  { name: "Back Bay", at: { lat: 42.3503, lng: -71.081 } },
  { name: "Beacon Hill", at: { lat: 42.3588, lng: -71.0707 } },
  { name: "North End", at: { lat: 42.3647, lng: -71.0542 } },
  { name: "West End", at: { lat: 42.364, lng: -71.064 } },
  { name: "Chinatown", at: { lat: 42.3501, lng: -71.0624 } },
  { name: "South End", at: { lat: 42.3388, lng: -71.0765 } },
  { name: "Fenway", at: { lat: 42.3429, lng: -71.1003 } },
  { name: "Kenmore", at: { lat: 42.3487, lng: -71.0952 } },
  { name: "Mission Hill", at: { lat: 42.3299, lng: -71.1062 } },
  { name: "Allston", at: { lat: 42.3539, lng: -71.1337 } },
  { name: "Brighton", at: { lat: 42.3464, lng: -71.1627 } },
  { name: "Jamaica Plain", aliases: ["jp"], at: { lat: 42.3097, lng: -71.1151 } },
  { name: "Roxbury", at: { lat: 42.3152, lng: -71.0914 } },
  { name: "Dorchester", at: { lat: 42.3016, lng: -71.0676 } },
  { name: "South Boston", aliases: ["southie"], at: { lat: 42.3381, lng: -71.0476 } },
  { name: "Seaport", at: { lat: 42.3519, lng: -71.0446 } },
  { name: "East Boston", aliases: ["eastie"], at: { lat: 42.3702, lng: -71.0389 } },
  { name: "Charlestown", at: { lat: 42.3782, lng: -71.0602 } },
  { name: "Roslindale", at: { lat: 42.2832, lng: -71.127 } },
  { name: "West Roxbury", at: { lat: 42.2793, lng: -71.1595 } },
  { name: "Hyde Park", at: { lat: 42.2565, lng: -71.1241 } },
  { name: "Mattapan", at: { lat: 42.2771, lng: -71.0914 } },
  { name: "Cambridge", at: { lat: 42.3736, lng: -71.1097 } },
  { name: "Harvard Square", aliases: ["harvard"], at: { lat: 42.3736, lng: -71.119 } },
  { name: "Central Square", at: { lat: 42.3654, lng: -71.1037 } },
  { name: "Kendall Square", aliases: ["kendall", "mit"], at: { lat: 42.3629, lng: -71.0901 } },
  { name: "Inman Square", at: { lat: 42.3743, lng: -71.1007 } },
  { name: "Porter Square", at: { lat: 42.3884, lng: -71.1191 } },
  { name: "Somerville", at: { lat: 42.3876, lng: -71.0995 } },
  { name: "Davis Square", aliases: ["davis"], at: { lat: 42.3967, lng: -71.1223 } },
  { name: "Union Square", at: { lat: 42.3794, lng: -71.0937 } },
  { name: "Assembly Square", at: { lat: 42.3925, lng: -71.077 } },
  { name: "Brookline", at: { lat: 42.3318, lng: -71.1212 } },
  { name: "Coolidge Corner", at: { lat: 42.342, lng: -71.1212 } },
];

/** The gazetteer entry for a place name or alias (case-insensitive), or null. */
export function findPlace(name: string): (typeof GAZETTEER)[number] | null {
  const q = name.trim().toLowerCase();
  return GAZETTEER.find((p) => p.name.toLowerCase() === q || p.aliases?.includes(q)) ?? null;
}

/** Place names found in a sentence, longest first ("Harvard Square" before "Harvard"). */
export function placeInText(text: string): string | null {
  const t = ` ${text.toLowerCase().replace(/[^a-z0-9 ]/g, " ")} `;
  const names = GAZETTEER.flatMap((p) => [p.name, ...(p.aliases ?? [])].map((n) => ({ n, p }))).sort(
    (a, b) => b.n.length - a.n.length,
  );
  const hit = names.find(({ n }) => t.includes(` ${n.toLowerCase()} `));
  return hit ? hit.p.name : null;
}

// ---- Where distances are measured from ----

export type OriginInput = {
  filters: SearchFilters;
  device: LatLng;
  mapCenter: LatLng;
  home: LatLng | null;
  work: LatLng | null;
};

/** The search's reference point, with a note when a place the Player asked for is missing. */
export function resolveOrigin({ filters, device, mapCenter, home, work }: OriginInput): { origin: LatLng; note?: string } {
  if (filters.near === "home") return home ? { origin: home } : { origin: mapCenter, note: "No home place set: using the map center" };
  if (filters.near === "work") return work ? { origin: work } : { origin: mapCenter, note: "No work place set: using the map center" };
  if (filters.nearPlace) {
    const p = findPlace(filters.nearPlace);
    return p ? { origin: p.at } : { origin: mapCenter, note: `"${filters.nearPlace}" not found: using the map center` };
  }
  return { origin: device };
}

// ---- Day ----

const WEEKDAY_INDEX: Record<Exclude<Day, "today" | "tomorrow">, number> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };

/** The New York date the search is about: today unless a day was asked (next such weekday, today included). */
export function searchDate(now: Date, day: Day | undefined): { year: number; month: number; day: number } {
  if (!day || day === "today") return addDaysNY(now, 0);
  if (day === "tomorrow") return addDaysNY(now, 1);
  const ahead = (WEEKDAY_INDEX[day] - nyParts(now).weekday + 7) % 7;
  return addDaysNY(now, ahead);
}

/** The instant to evaluate hours at: `openAfter` on the search date, else noon (or now when today). */
export function searchInstant(now: Date, filters: SearchFilters): Date {
  const d = searchDate(now, filters.day);
  if (filters.openAfter) {
    const [h, m] = filters.openAfter.split(":").map(Number);
    return nyToUtc(d.year, d.month, d.day, h, m);
  }
  return nyToUtc(d.year, d.month, d.day, 12, 0);
}

// ---- Chips ----

export type FilterChip = { id: string; label: string; icon: string; remove: (f: SearchFilters) => SearchFilters };

const DAY_LABEL: Record<Day, string> = {
  today: "Today",
  tomorrow: "Tomorrow",
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};

const without = <K extends keyof SearchFilters>(key: K) => (f: SearchFilters): SearchFilters => {
  const next = { ...f };
  delete next[key];
  return next;
};

/** One removable chip per extracted requirement, in a stable order. */
export function filtersToChips(f: SearchFilters): FilterChip[] {
  const chips: FilterChip[] = [];
  for (const s of f.sports)
    chips.push({
      id: `sport:${s}`,
      label: getSport(s).label,
      icon: getSport(s).icon,
      remove: (x) => ({ ...x, sports: x.sports.filter((k) => k !== s) }),
    });
  if (f.lit) chips.push({ id: "lit", label: "Lit", icon: "lightbulb-outline", remove: without("lit") });
  if (f.openNow) chips.push({ id: "openNow", label: "Open now", icon: "clock-outline", remove: without("openNow") });
  if (f.day) chips.push({ id: "day", label: DAY_LABEL[f.day], icon: "calendar", remove: without("day") });
  if (f.openAfter) {
    const [h, m] = f.openAfter.split(":").map(Number);
    chips.push({ id: "openAfter", label: `After ${formatTime(h * 60 + m)}`, icon: "clock-outline", remove: without("openAfter") });
  }
  for (const k of f.accessibility)
    chips.push({
      id: `a11y:${k}`,
      label: getPictogram(k).label,
      icon: getPictogram(k).icon,
      remove: (x) => ({ ...x, accessibility: x.accessibility.filter((a) => a !== k) }),
    });
  if (f.near) chips.push({ id: "near", label: { me: "Near me", home: "Near home", work: "Near work" }[f.near], icon: "map-marker-outline", remove: without("near") });
  if (f.nearPlace) chips.push({ id: "nearPlace", label: `In ${f.nearPlace}`, icon: "map-marker-outline", remove: without("nearPlace") });
  if (f.maxDistanceMi !== undefined)
    chips.push({ id: "maxDistance", label: `Within ${f.maxDistanceMi} mi`, icon: "map-marker-distance", remove: without("maxDistanceMi") });
  if (f.freeOnly) chips.push({ id: "free", label: "Free", icon: "tag-outline", remove: without("freeOnly") });
  if (f.indoor !== undefined)
    chips.push({ id: "indoor", label: f.indoor ? "Indoor" : "Outdoor", icon: f.indoor ? "home-outline" : "tree-outline", remove: without("indoor") });
  if (f.wantsGroup) chips.push({ id: "group", label: "With a Group", icon: "account-group", remove: without("wantsGroup") });
  if (f.beginnerFriendly) chips.push({ id: "beginner", label: "Beginners welcome", icon: "sprout", remove: without("beginnerFriendly") });
  if (f.adaptive) chips.push({ id: "adaptive", label: "Adaptive", icon: "wheelchair-accessibility", remove: without("adaptive") });
  return chips;
}

export function hasAnyFilter(f: SearchFilters): boolean {
  return filtersToChips(f).length > 0;
}

/** The closest gazetteer place, to name a saved position ("near Kenmore"). */
export function nearestPlaceName(at: LatLng): string {
  let best = GAZETTEER[0];
  let bestD = Infinity;
  for (const p of GAZETTEER) {
    const d = (p.at.lat - at.lat) ** 2 + ((p.at.lng - at.lng) * Math.cos((at.lat * Math.PI) / 180)) ** 2;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best.name;
}
