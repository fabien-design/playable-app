import type { PictogramKey } from "./catalog";
import { meetsNeeds, type FieldStatus } from "./confidence";
import { isOpenAt, type Schedule } from "./hours";

export type AdvancedFilters = {
  verifiedOnly: boolean;
  lit: boolean;
  indoor: boolean;
  surface?: string | null;
  openAt?: Date | null;
};

export const EMPTY_ADVANCED_FILTERS: AdvancedFilters = {
  verifiedOnly: false,
  lit: false,
  indoor: false,
  surface: null,
  openAt: null,
};

export type FilterableVenue = {
  id: string;
  indoor: boolean;
  surfaceLabel: string | null;
  schedule: Schedule;
  pictograms: Record<PictogramKey, FieldStatus>;
};

export function applyAdvancedFilters<V extends FilterableVenue>(
  venues: V[],
  filters: AdvancedFilters,
  required: readonly PictogramKey[],
): V[] {
  const surface = filters.surface ? filters.surface.toLowerCase() : null;
  return venues.filter((v) => {
    if (filters.verifiedOnly && !meetsNeeds(v.pictograms, required)) return false;
    if (filters.lit) {
      const l = v.pictograms.lighting;
      if (l.state !== "yes") return false;
      if (filters.verifiedOnly && !l.verified) return false;
    }
    if (filters.indoor && v.indoor !== true) return false;
    if (surface !== null && (v.surfaceLabel === null || v.surfaceLabel.toLowerCase() !== surface)) return false;
    if (filters.openAt && isOpenAt(v.schedule, filters.openAt) !== true) return false;
    return true;
  });
}

export function countActive(filters: AdvancedFilters): number {
  return (
    Number(filters.verifiedOnly) +
    Number(filters.lit) +
    Number(filters.indoor) +
    Number(!!filters.surface) +
    Number(!!filters.openAt)
  );
}
