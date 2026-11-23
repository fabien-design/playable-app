// Group list filters: sport, max distance, adaptive only. Free feature (ADR-0017).
// Pure TypeScript: no React, no DB.

import type { SportKey } from "./catalog";

export type GroupFilter = { sport: SportKey | null; maxMi: number | null; adaptiveOnly: boolean };

export const EMPTY_GROUP_FILTER: GroupFilter = { sport: null, maxMi: null, adaptiveOnly: false };

/** Distance caps offered in the UI, in miles. null means no cap. */
export const DISTANCE_OPTIONS: readonly (number | null)[] = [null, 1, 3, 5, 10];

export type FilterableGroup = { sport: SportKey; distanceMi: number; adaptive: boolean };

/** Keeps order and object references; maxMi is inclusive. */
export function applyGroupFilters<T extends FilterableGroup>(
  groups: readonly T[],
  filter: GroupFilter,
): T[] {
  return groups.filter(
    (g) =>
      (filter.sport === null || g.sport === filter.sport) &&
      (filter.maxMi === null || g.distanceMi <= filter.maxMi) &&
      (!filter.adaptiveOnly || g.adaptive),
  );
}

export function isFilterActive(filter: GroupFilter): boolean {
  return filter.sport !== null || filter.maxMi !== null || filter.adaptiveOnly;
}

/** Unique sports, in order of first appearance. */
export function sportOptions(groups: readonly { sport: SportKey }[]): SportKey[] {
  return [...new Set(groups.map((g) => g.sport))];
}

export function distanceLabel(mi: number | null): string {
  return mi === null ? "Any distance" : `${mi} mi`;
}
