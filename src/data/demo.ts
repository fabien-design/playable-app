// Demo-wide data: counts for the Profile debug line, and Reset demo.
import { count } from "drizzle-orm";

import { db } from "@/db/client";
import { groups, venues } from "@/db/schema";
import { resetDemo as resetSeed } from "@/db/seed";

export const venueCountQuery = () => db.select({ n: count() }).from(venues);
export const groupCountQuery = () => db.select({ n: count() }).from(groups);

/** Wipes the database and re-seeds (Profile → Reset demo). */
export function resetDemo() {
  resetSeed(db);
}
