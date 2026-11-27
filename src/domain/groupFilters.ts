// Group list filters: search text, sport, level, max distance, adaptive only. Free feature (ADR-0017).
// Pure TypeScript: no React, no DB.

import { getSport, type SportKey } from "./catalog";
import type { GroupLevel } from "./groups";

/** "beginner" means Beginner friendly: beginnerFriendly Groups and Beginner level Groups. */
export type LevelFilter = "beginner" | "level1" | "level2" | "level3";

export type GroupFilter = {
  sport: SportKey | null;
  maxMi: number | null;
  adaptiveOnly: boolean;
  /** Free text matched on the Group title, the Venue name and the sport. */
  query?: string;
  level?: LevelFilter | null;
};

export const EMPTY_GROUP_FILTER: GroupFilter = { sport: null, maxMi: null, adaptiveOnly: false };

/** Distance caps offered in the UI, in miles. null means no cap. */
export const DISTANCE_OPTIONS: readonly (number | null)[] = [null, 1, 3, 5, 10];

export const LEVEL_OPTIONS: readonly { value: LevelFilter | null; label: string }[] = [
  { value: null, label: "Any level" },
  { value: "beginner", label: "Beginner friendly" },
  { value: "level1", label: "Level 1" },
  { value: "level2", label: "Level 2" },
  { value: "level3", label: "Level 3" },
];

export type FilterableGroup = {
  sport: SportKey;
  distanceMi: number;
  adaptive: boolean;
  title?: string;
  venue?: { name: string };
  level?: GroupLevel;
  beginnerFriendly?: boolean;
};

/** Lowercase, accents removed, spaces collapsed. */
export function normalizeText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Every word of the query must appear in the title, the Venue name or the sport label. */
export function matchesQuery(g: FilterableGroup, query: string | undefined): boolean {
  const q = normalizeText(query ?? "");
  if (!q) return true;
  const hay = normalizeText([g.title ?? "", g.venue?.name ?? "", getSport(g.sport).label].join(" "));
  return q.split(" ").every((w) => hay.includes(w));
}

/** "Open to all" Groups match every level. */
export function matchesLevel(g: FilterableGroup, level: LevelFilter | null | undefined): boolean {
  if (!level) return true;
  const gl = g.level ?? "all";
  if (gl === "all") return true;
  if (level === "beginner") return g.beginnerFriendly === true || gl === "beginner";
  return gl === level;
}

/** Keeps order and object references; maxMi is inclusive. */
export function applyGroupFilters<T extends FilterableGroup>(groups: readonly T[], filter: GroupFilter): T[] {
  return groups.filter(
    (g) =>
      (filter.sport === null || g.sport === filter.sport) &&
      (filter.maxMi === null || g.distanceMi <= filter.maxMi) &&
      (!filter.adaptiveOnly || g.adaptive) &&
      matchesLevel(g, filter.level) &&
      matchesQuery(g, filter.query),
  );
}

export function isFilterActive(filter: GroupFilter): boolean {
  return filter.sport !== null || filter.maxMi !== null || filter.adaptiveOnly || !!filter.level || !!normalizeText(filter.query ?? "");
}

/** Unique sports, in order of first appearance. */
export function sportOptions(groups: readonly { sport: SportKey }[]): SportKey[] {
  return [...new Set(groups.map((g) => g.sport))];
}

export function distanceLabel(mi: number | null): string {
  return mi === null ? "Any distance" : `${mi} mi`;
}
