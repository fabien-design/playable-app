// Player repository. Screens use these functions and the hooks in ./hooks, never src/db.
import { eq, inArray } from "drizzle-orm";

import { db } from "@/db/client";
import { players, type Player } from "@/db/schema";
import type { PictogramKey, SportKey } from "@/domain/catalog";
import type { LatLng } from "@/domain/distance";

export type { Player };

export const PERSONA_IDS = ["player_alex", "player_maya"] as const;

export function activePlayerQuery() {
  return db.select().from(players).where(eq(players.isActive, true)).limit(1);
}

const order = (id: string) => (PERSONA_IDS as readonly string[]).indexOf(id);

/** The demo personas, Alex then Maya. */
export function listPersonas(): Player[] {
  const rows = db.select().from(players).where(inArray(players.id, [...PERSONA_IDS])).all();
  return [...rows].sort((a, b) => order(a.id) - order(b.id));
}

/** Switches the current persona (Alex ↔ Maya). */
export function setActivePlayer(playerId: string) {
  db.transaction((tx) => {
    tx.update(players).set({ isActive: false }).where(eq(players.isActive, true)).run();
    tx.update(players).set({ isActive: true }).where(eq(players.id, playerId)).run();
  });
}

export function setNeeds(playerId: string, needs: PictogramKey[]) {
  db.update(players).set({ needs }).where(eq(players.id, playerId)).run();
}

export function setFavoriteSports(playerId: string, favoriteSports: SportKey[]) {
  db.update(players).set({ favoriteSports }).where(eq(players.id, playerId)).run();
}

/** Home or Work, used by "near home" / "near work" searches. Stays on the phone. */
export function setPlace(playerId: string, place: "home" | "work", at: LatLng) {
  const values = place === "home" ? { homeLat: at.lat, homeLng: at.lng } : { workLat: at.lat, workLng: at.lng };
  db.update(players).set(values).where(eq(players.id, playerId)).run();
}
