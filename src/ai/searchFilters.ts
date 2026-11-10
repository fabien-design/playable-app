// Validates what the AI returns. Lenient on purpose: an unknown or malformed value is dropped,
// never trusted, and never fails the whole search.
import { z } from "zod";

import { isPictogramKey, isSportKey, type PictogramKey, type SportKey } from "@/domain/catalog";
import { DAYS, type SearchFilters } from "@/domain/search";

const optBool = z.boolean().optional().catch(undefined);
const unique = <T,>(xs: T[]) => [...new Set(xs)];

export const searchFiltersSchema = z.object({
  sports: z
    .array(z.unknown())
    .catch([])
    .transform((xs) => unique(xs.filter((x): x is SportKey => typeof x === "string" && isSportKey(x)))),
  lit: optBool,
  openNow: optBool,
  day: z.enum(DAYS).optional().catch(undefined),
  openAfter: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .optional()
    .catch(undefined),
  accessibility: z
    .array(z.unknown())
    .catch([])
    .transform((xs) => unique(xs.filter((x): x is PictogramKey => typeof x === "string" && isPictogramKey(x)))),
  near: z.enum(["me", "home", "work"]).optional().catch(undefined),
  nearPlace: z.string().trim().min(1).max(60).optional().catch(undefined),
  maxDistanceMi: z.number().positive().max(50).optional().catch(undefined),
  freeOnly: optBool,
  indoor: optBool,
  wantsGroup: optBool,
  beginnerFriendly: optBool,
  adaptive: optBool,
});

/** SearchFilters from untrusted JSON, or null if it isn't an object at all. */
export function parseFilters(raw: unknown): SearchFilters | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const r = searchFiltersSchema.safeParse(raw);
  if (!r.success) return null;
  // Drop keys left undefined, so results compare cleanly.
  return Object.fromEntries(Object.entries(r.data).filter(([, v]) => v !== undefined)) as SearchFilters;
}
