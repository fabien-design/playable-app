// Backup answers for the demo (ADR-0024): when Gemini fails, times out or returns nothing,
// the app uses these instead, so a live demo never breaks. Fictional data only.
import type { VenueExtraction } from "./extraction";
import { AiError } from "./gemini";
import { logAi } from "./log";

/**
 * What Gemini reads on the demo photo (assets/demo/riverside-park-sign.jpg):
 * the Riverside Park Tennis Courts sign. Quotes are copied from the sign.
 */
export const BACKUP_PHOTO_EXTRACTION: VenueExtraction = {
  venues: [
    {
      name: "Riverside Park Tennis Courts",
      address: "Riverside Park, Boston, MA",
      lat: 42.3437,
      lng: -71.0805,
      sports: ["tennis"],
      accessType: "public",
      indoor: false,
      surfaceLabel: "Hard court",
      openingHours: "Mo-Fr 06:00-22:00; Sa-Su 07:00-21:00",
      facts: [
        { field: "entrance", value: "yes", confidence: 0.9, quote: "wheelchair-accessible entrance" },
        { field: "toilets", value: "yes", confidence: 0.9, quote: "accessible restroom" },
        { field: "path", value: "yes", confidence: 0.85, quote: "paved path from parking" },
        { field: "lighting", value: "yes", confidence: 0.9, quote: "court lighting" },
        { field: "seating", value: "yes", confidence: 0.85, quote: "benches with backrest" },
      ],
      events: [],
    },
  ],
};

/** Used when a link or pasted text can't be read by Gemini (or the page can't be fetched). */
export const BACKUP_PAGE_EXTRACTION: VenueExtraction = {
  venues: [
    {
      name: "Harborview Community Courts",
      address: "Harborview Park, Boston, MA",
      lat: 42.3521,
      lng: -71.0446,
      sports: ["basketball", "pickleball"],
      accessType: "public",
      indoor: false,
      surfaceLabel: "Acrylic hard court",
      openingHours: "Mo-Su 07:00-21:00",
      facts: [
        { field: "path", value: "yes", confidence: 0.8, quote: "Step-free paved path from the street" },
        { field: "lighting", value: "yes", confidence: 0.8, quote: "Lighted courts" },
        { field: "toilets", value: "partial", confidence: 0.7, quote: "Restroom open in season" },
      ],
      events: [
        {
          title: "Open pickleball night",
          startsAt: "2026-12-03T18:00:00-05:00",
          sport: "pickleball",
          organizer: "Harborview Neighbors (demo)",
        },
      ],
    },
  ],
};

/** Used when a voice search recording can't be transcribed. Matches the demo photo's Venue. */
export const BACKUP_VOICE_SENTENCE = "wheelchair accessible tennis court with lights";

/** Deep copy, so a screen editing the result never changes the backup itself. */
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/**
 * Runs an AI job; on any failure or empty answer, logs it and returns the backup instead.
 * Never throws.
 */
export async function withBackup<T>(
  label: string,
  job: () => Promise<T | null | undefined>,
  backup: T,
  isEmpty: (x: T) => boolean = () => false,
): Promise<T> {
  const started = Date.now();
  let error: string;
  try {
    const out = await job();
    if (out !== null && out !== undefined && !isEmpty(out)) return out;
    error = "empty: nothing usable in the answer";
  } catch (e) {
    error = e instanceof AiError ? `${e.reason}: ${e.message}` : e instanceof Error ? e.message : String(e);
  }
  logAi({
    kind: "ai-call",
    model: "backup",
    sentence: label,
    outcome: "backup",
    durationMs: Date.now() - started,
    attempts: 0,
    error,
  });
  return copy(backup);
}

export const noVenues = (x: VenueExtraction) => x.venues.length === 0;
