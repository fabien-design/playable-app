import type { FieldKey, SportKey } from "./catalog";

export type VenueFit = { sports: readonly SportKey[]; indoor: boolean };

const NO_SURFACE_SPORTS: readonly SportKey[] = ["swimming", "fitness"];

/** Whether a Targeted question makes sense for this Venue (no surface for pools/gyms, no lighting indoors). */
export function fieldFitsVenue(field: FieldKey, venue: VenueFit): boolean {
  if (field === "surface") return !venue.sports.every((s) => NO_SURFACE_SPORTS.includes(s));
  if (field === "lighting") return !venue.indoor;
  return true;
}
