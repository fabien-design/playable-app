// The on-device database (ADR-0003). Only src/data/ imports this; screens never do.
import { drizzle } from "drizzle-orm/expo-sqlite";
import { openDatabaseSync } from "expo-sqlite";

import * as schema from "./schema";

export const DB_NAME = "playable.db";

// enableChangeListener lets useLiveQuery re-render screens when rows change.
export const expoDb = openDatabaseSync(DB_NAME, { enableChangeListener: true });
expoDb.execSync("PRAGMA foreign_keys = ON;");

export const db = drizzle(expoDb, { schema });
export type Db = typeof db;
