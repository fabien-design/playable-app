export type Candidate = { name: string; lat?: number | null; lng?: number | null };
export type Existing = { id: string; name: string; lat: number; lng: number };

export function slugId(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const GENERIC = new Set(["park", "playground", "courts", "court", "field"]);

export function normName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .split(/\s+/)
    .filter((w) => w && !GENERIC.has(w))
    .join(" ");
}

function distanceM(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(bLat - aLat);
  const dLng = rad(bLng - aLng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function findMatch<T extends Existing>(candidate: Candidate, existing: T[]): T | null {
  const n = normName(candidate.name);
  const byName = existing.find((e) => normName(e.name) === n);
  if (byName) return byName;
  const { lat, lng } = candidate;
  if (typeof lat !== "number" || typeof lng !== "number") return null;
  let best: T | null = null;
  let bestD = Infinity;
  for (const e of existing) {
    const d = distanceM(lat, lng, e.lat, e.lng);
    if (d <= 100 && d < bestD) {
      best = e;
      bestD = d;
    }
  }
  return best;
}

// Towns next to Boston that urbnparks files as neighborhoods.
const TOWNS = ["Brookline", "Cambridge", "Somerville", "Newton", "Quincy", "Watertown", "Medford", "Chelsea"];

export function parkQuery(name: string, neighborhood?: string | null): string {
  // Nominatim finds nothing when a Boston neighborhood is added ("Polcari Playground, Downtown, Boston, MA"),
  // so the neighborhood is only used when it is a separate town.
  const hood = (neighborhood ?? "").toLowerCase();
  const town = TOWNS.find((t) => hood.includes(t.toLowerCase()));
  return town ? `${name}, ${town}, MA` : `${name}, Boston, MA`;
}
