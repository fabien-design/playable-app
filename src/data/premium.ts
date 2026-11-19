// Premium: a demo flag on the Player row (players.premiumSince).
import { eq } from "drizzle-orm";

import { db } from "@/db/client";
import { players } from "@/db/schema";
import { isPremium } from "@/domain/premium";

import { useActivePlayer } from "./hooks";

export function setPremium(playerId: string, on: boolean, now = new Date()): void {
  db.update(players)
    .set({ premiumSince: on ? now.toISOString() : null })
    .where(eq(players.id, playerId))
    .run();
}

export function usePremium(): { isPremium: boolean } {
  return { isPremium: isPremium(useActivePlayer()) };
}
