export type GeoHit = { lat: number; lng: number; label: string };

// Looks up an address on OpenStreetMap Nominatim. Only the query string is sent. Never throws.
export async function geocodeAddress(
  address: string,
  deps: { fetch?: typeof fetch } = {},
): Promise<GeoHit | null> {
  const doFetch = deps.fetch ?? fetch;
  if (!address.trim()) {
    console.log("[GEO] empty query");
    return null;
  }
  try {
    const res = await doFetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(address)}`,
      { headers: { "User-Agent": "SportNearMeDemoBot/1.0 (education project)" } },
    );
    if (!res.ok) {
      console.log(`[GEO] "${address}" -> HTTP ${res.status}`);
      return null;
    }
    let body: { lat?: unknown; lon?: unknown; display_name?: unknown }[];
    try {
      body = await res.json();
    } catch {
      console.log(`[GEO] "${address}" -> invalid JSON`);
      return null;
    }
    const first = Array.isArray(body) ? body[0] : undefined;
    const lat = Number(first?.lat);
    const lng = Number(first?.lon);
    if (!first || first.lat === undefined || first.lon === undefined || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      console.log(`[GEO] "${address}" -> no result`);
      return null;
    }
    const label = typeof first.display_name === "string" && first.display_name ? first.display_name : address;
    console.log(`[GEO] "${address}" -> ${lat},${lng}`);
    return { lat, lng, label };
  } catch (e) {
    console.log(`[GEO] "${address}" -> network error ${String(e)}`);
    return null;
  }
}

export async function geocodeVenue(
  venue: { name: string; address?: string | null },
  deps: { fetch?: typeof fetch } = {},
): Promise<(GeoHit & { query: string }) | null> {
  const queries: string[] = [];
  const address = venue.address?.trim();
  let city = "Boston";
  if (address) {
    queries.push(/[A-Z]{2}|Massachusetts/.test(address) ? address : `${address}, MA`);
    const i = address.indexOf(",");
    const parts = i >= 0 ? address.slice(i + 1).split(",").map((p) => p.trim()) : [];
    const part = parts.find((p) => p && !/^[A-Z]{2}$|Massachusetts|United States|\d/.test(p));
    if (part) city = part;
  }
  queries.push(`${venue.name}, ${city}, MA`);
  try {
    for (const query of queries) {
      const hit = await geocodeAddress(query, deps);
      if (hit) return { ...hit, query };
    }
  } catch {
    return null;
  }
  return null;
}
