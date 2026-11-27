// Notices: what changed in the active Player's Groups (ADR-0025). Created by src/data/groups.ts.
import { and, desc, eq } from "drizzle-orm";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";

import { db } from "@/db/client";
import { notices, type Notice } from "@/db/schema";

export type { Notice };

/** The Player's Notices, newest first, live. */
export function useNotices(playerId: string | null): Notice[] {
  const { data } = useLiveQuery(
    db.select().from(notices).where(eq(notices.playerId, playerId ?? "")).orderBy(desc(notices.createdAt)).limit(100),
    [playerId],
  );
  return data;
}

export function useUnreadNoticeCount(playerId: string | null): number {
  const { data } = useLiveQuery(
    db.select({ id: notices.id }).from(notices).where(and(eq(notices.playerId, playerId ?? ""), eq(notices.read, false))),
    [playerId],
  );
  return data.length;
}

export function markNoticesRead(playerId: string): void {
  db.update(notices).set({ read: true }).where(and(eq(notices.playerId, playerId), eq(notices.read, false))).run();
}
