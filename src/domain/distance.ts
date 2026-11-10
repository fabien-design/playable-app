// Distances in miles (no PostGIS on the phone, ADR-0003).

export type LatLng = { lat: number; lng: number };

/** Downtown Boston: map fallback when location is refused or far away. */
export const BOSTON_CENTER: LatLng = { lat: 42.3601, lng: -71.0589 };

/** Beyond this, the Player is not in the demo area: the map centers on Boston instead. */
export const DEMO_AREA_RADIUS_MI = 40;

const EARTH_RADIUS_MI = 3958.8;
const rad = (deg: number) => (deg * Math.PI) / 180;

export function haversineMi(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_MI * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** "0.4 mi" (one decimal under 10 mi, at least 0.1), "12 mi" above. */
export function formatMiles(mi: number): string {
  if (mi < 10) return `${Math.max(0.1, Math.round(mi * 10) / 10).toFixed(1)} mi`;
  return `${Math.round(mi)} mi`;
}

export function isNearBoston(p: LatLng): boolean {
  return haversineMi(p, BOSTON_CENTER) <= DEMO_AREA_RADIUS_MI;
}
