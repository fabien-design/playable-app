// Matching of the links a Player or a source gives for a Venue, so the same page is not added twice.
// Pure TypeScript (no React, no DB).

/** A link already shared for a Venue: the URL as given and a readable name. */
export type SharedSource = { url: string; name: string };

/**
 * Canonical form of a source URL, used as the match key: "boston.gov/parks?id=2".
 * Host lowercased without "www.", protocol, trailing slashes and fragment dropped, query kept.
 * A missing protocol is read as https. Returns null when the input is empty, not http(s) or unparseable.
 */
export function normalizeSourceUrl(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;

  // "about:text" or "mailto:x" look like a scheme; only "host:port" is allowed without "://".
  const hasScheme = raw.includes("://");
  if (!hasScheme && /^[a-z][a-z0-9+.-]*:(?!\d)/i.test(raw)) return null;

  let parsed: URL;
  try {
    parsed = new URL(hasScheme ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  if (parsed.username || parsed.password) return null;

  const hostname = parsed.hostname.replace(/^www\./, "");
  if (!hostname) return null;
  const port = parsed.port ? `:${parsed.port}` : "";
  const path = parsed.pathname.replace(/\/+$/, "");

  return `${hostname}${port}${path}${parsed.search}`;
}

/** The first shared source whose URL matches the input, or null. */
export function findSharedSource(input: string, sources: readonly SharedSource[]): SharedSource | null {
  const key = normalizeSourceUrl(input);
  if (key === null) return null;
  return sources.find((source) => normalizeSourceUrl(source.url) === key) ?? null;
}

/** Drops invalid links, keeps the first of each URL, and sorts by name (case-insensitive). */
export function dedupeSources(sources: readonly SharedSource[]): SharedSource[] {
  const seen = new Set<string>();
  const kept: SharedSource[] = [];
  for (const source of sources) {
    const key = normalizeSourceUrl(source.url);
    if (key === null || seen.has(key)) continue;
    seen.add(key);
    kept.push(source);
  }
  const byName = (a: SharedSource, b: SharedSource) => {
    const x = a.name.toLowerCase();
    const y = b.name.toLowerCase();
    return x < y ? -1 : x > y ? 1 : 0;
  };
  return kept.sort(byName);
}
