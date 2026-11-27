// Venue links and Player suggestions (feedback round 1): the Google listing (photos, reviews),
// a link a Player adds, and a pin a Player moves. Pure TypeScript, no React, no DB.

import { haversineMi, type LatLng } from "./distance";
import { normalizeSourceUrl } from "./sourceUrl";

export type SuggestionKind = "link" | "location";

/** A Player can't move a pin further than this (a typo, not a different Venue). */
export const MAX_MOVE_MI = 1;

/**
 * Google Maps listing for a Venue, with its photos and reviews. Uses the free Maps URL scheme
 * (no API key, no billing): a search on the name, city and coordinates opens the place card.
 */
export function googleListingUrl(v: { name: string; city?: string | null; lat: number; lng: number }): string {
  const name = v.name.replace(/\s*\(demo\)\s*$/i, "").trim();
  const query = [name, v.city].filter(Boolean).join(", ");
  const params = new URLSearchParams({ api: "1", query: query || `${v.lat},${v.lng}` });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

export type LinkCheck = { ok: true; url: string; label: string } | { ok: false; error: string };

/** A Player's link: http(s) only, given a readable label (the host) when none is typed. */
export function checkSuggestedLink(input: string, label?: string): LinkCheck {
  const key = normalizeSourceUrl(input);
  if (key === null) return { ok: false, error: "Enter a web link, like cityparks.org/court." };
  const raw = input.trim();
  const url = raw.includes("://") ? raw : `https://${raw}`;
  const host = key.split("/")[0];
  return { ok: true, url, label: label?.trim() || host };
}

export type MoveCheck = { ok: true } | { ok: false; error: string };

export function checkPinMove(from: LatLng, to: LatLng): MoveCheck {
  const mi = haversineMi(from, to);
  if (mi > MAX_MOVE_MI) return { ok: false, error: `That's ${mi.toFixed(1)} mi away. Pins can move up to ${MAX_MOVE_MI} mi: for a different place, add it with +.` };
  return { ok: true };
}

type Row = { kind: SuggestionKind; lat: number | null; lng: number | null; createdAt: string };

/** The latest location a Player suggested for a Venue, or null. */
export function latestLocation(rows: readonly Row[]): LatLng | null {
  const loc = rows
    .filter((r) => r.kind === "location" && r.lat !== null && r.lng !== null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  return loc ? { lat: loc.lat as number, lng: loc.lng as number } : null;
}
