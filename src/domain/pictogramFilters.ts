// Pictogram filters: pure helpers to narrow Venues by required Pictogram keys.
// Free for every Player (ADR-0005, ADR-0017). A key passes only if its state is "yes" and verified.
import { PICTOGRAM_KEYS, type PictogramKey } from "./catalog";
import { meetsNeeds, type FieldStatus } from "./confidence";

export type PictogramFilterable = { pictograms: Record<PictogramKey, FieldStatus> };

export function applyPictogramFilter<V extends PictogramFilterable>(
  venues: readonly V[],
  keys: readonly PictogramKey[],
): V[] {
  if (keys.length === 0) return [...venues];
  return venues.filter((v) => meetsNeeds(v.pictograms, keys));
}

export function togglePictogramKey(
  keys: readonly PictogramKey[],
  key: PictogramKey,
): PictogramKey[] {
  const next = new Set(keys);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  return PICTOGRAM_KEYS.filter((k) => next.has(k));
}

export function pictogramFilterCount(keys: readonly PictogramKey[]): number {
  return new Set(keys).size;
}
