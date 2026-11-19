// Writes the seed into the database: on first launch (when `players` is empty) and on Reset demo.
import { count } from "drizzle-orm";
import type { BaseSQLiteDatabase, SQLiteTable } from "drizzle-orm/sqlite-core";

import * as schema from "../schema";
import { buildSeed } from "./data";
import { AFFILIATE_OFFERS, FEATURED_LISTINGS, SPONSORED_CARDS, SPONSOR_ROWS } from "./economy";

type SyncDb = BaseSQLiteDatabase<"sync", any, typeof schema>;

const CHUNK = 100;

function insertAll<T extends SQLiteTable>(tx: SyncDb, table: T, rows: T["$inferInsert"][]) {
  for (let i = 0; i < rows.length; i += CHUNK) {
    tx.insert(table).values(rows.slice(i, i + CHUNK)).run();
  }
}

/** Children first, so foreign keys never point to a deleted row. */
const TABLES_DELETE_ORDER: SQLiteTable[] = [
  schema.featuredListings,
  schema.sponsoredCards,
  schema.affiliateOffers,
  schema.donations,
  schema.pointsLedger,
  schema.groupReports,
  schema.groupMembers,
  schema.groups,
  schema.events,
  schema.observations,
  schema.corrections,
  schema.checkins,
  schema.charities,
  schema.sponsors,
  schema.venues,
  schema.players,
];

export function seedDatabase(db: SyncDb, now: Date = new Date()) {
  const s = buildSeed(now);
  db.transaction((tx) => {
    insertAll(tx, schema.players, s.players);
    insertAll(tx, schema.venues, s.venues);
    insertAll(tx, schema.observations, s.observations);
    insertAll(tx, schema.groups, s.groups);
    insertAll(tx, schema.groupMembers, s.groupMembers);
    insertAll(tx, schema.events, s.events);
    insertAll(tx, schema.charities, s.charities);
    insertAll(tx, schema.sponsors, SPONSOR_ROWS);
    insertAll(tx, schema.featuredListings, FEATURED_LISTINGS);
    insertAll(tx, schema.sponsoredCards, SPONSORED_CARDS);
    insertAll(tx, schema.affiliateOffers, AFFILIATE_OFFERS);
    insertAll(tx, schema.pointsLedger, s.pointsLedger);
  });
}

/** Seeds only if the database has no Players yet (first launch). Returns true if it seeded. */
export function ensureSeeded(db: SyncDb, now: Date = new Date()): boolean {
  const [{ n }] = db.select({ n: count() }).from(schema.players).all();
  if (n > 0) return false;
  seedDatabase(db, now);
  return true;
}

/** Wipes every table and re-seeds, "today" recomputed. */
export function resetDemo(db: SyncDb, now: Date = new Date()) {
  db.transaction((tx) => {
    for (const table of TABLES_DELETE_ORDER) tx.delete(table).run();
  });
  seedDatabase(db, now);
}
