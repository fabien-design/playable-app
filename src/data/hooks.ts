// Live hooks for screens: they re-render when the underlying rows change.
import { useLiveQuery } from "drizzle-orm/expo-sqlite";

import { groupCountQuery, venueCountQuery } from "./demo";
import { activePlayerQuery, type Player } from "./players";

/** The current persona (Alex or Maya), or null while loading. */
export function useActivePlayer(): Player | null {
  const { data } = useLiveQuery(activePlayerQuery());
  return data[0] ?? null;
}

/** Row counts shown on the temporary Profile debug line. */
export function useDemoCounts(): { venues: number; groups: number } {
  const v = useLiveQuery(venueCountQuery());
  const g = useLiveQuery(groupCountQuery());
  return { venues: v.data[0]?.n ?? 0, groups: g.data[0]?.n ?? 0 };
}
