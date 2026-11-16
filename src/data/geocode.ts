// Looks up a Venue address on OpenStreetMap Nominatim. Only the address is sent. Never throws.
export async function geocodeAddress(
  address: string,
  deps: { fetch?: typeof fetch } = {},
): Promise<{ lat: number; lng: number } | null> {
  const doFetch = deps.fetch ?? fetch;
  try {
    const res = await doFetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(address)}`,
      { headers: { "User-Agent": "PlayableDemoBot/1.0 (education project)" } },
    );
    if (!res.ok) return null;
    const body = (await res.json()) as { lat?: unknown; lon?: unknown }[];
    const first = Array.isArray(body) ? body[0] : undefined;
    const lat = Number(first?.lat);
    const lng = Number(first?.lon);
    if (!first || first.lat === undefined || first.lon === undefined || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return { lat, lng };
  } catch {
    return null;
  }
}
