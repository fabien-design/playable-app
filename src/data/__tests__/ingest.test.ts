/** @jest-environment node */
import { drizzle, type SQLJsDatabase } from "drizzle-orm/sql-js";
import { migrate } from "drizzle-orm/sql-js/migrator";
import initSqlJs from "sql.js";

import type { VenueExtraction } from "@/ai/extraction";
import * as schema from "@/db/schema";
import { saveExtraction } from "@/data/ingest";

jest.mock("@/db/client", () => ({ db: {} }));

const NOW = new Date("2026-11-10T14:00:00Z");
const META = { sourceUrl: "https://example.org/page", sourceName: "example.org" };

let db: SQLJsDatabase<typeof schema>;
beforeEach(async () => {
  const SQL = await initSqlJs();
  db = drizzle(new SQL.Database(), { schema });
  migrate(db, { migrationsFolder: "src/db/migrations" });
});

const seedVenue = (over: Partial<typeof schema.venues.$inferInsert> = {}) => {
  db.insert(schema.venues)
    .values({
      id: "v1",
      name: "Cabot Courts",
      sports: ["basketball"],
      lat: 42.36,
      lng: -71.06,
      city: "Boston",
      neighborhood: "Downtown",
      accessType: "public",
      indoor: false,
      illustration: "court",
      isDemo: true,
      ...over,
    } as typeof schema.venues.$inferInsert)
    .run();
};

const venue = (over: Partial<VenueExtraction["venues"][number]> = {}): VenueExtraction["venues"][number] => ({
  name: "Cabot Courts",
  sports: ["basketball"],
  facts: [],
  events: [],
  ...over,
});

const run = (venues: VenueExtraction["venues"]) => saveExtraction(db, { venues }, META, NOW);

describe("saveExtraction", () => {
  it("matches an existing venue by normalized name", () => {
    seedVenue();
    const r = run([venue({ name: "  cabot   COURTS! " })]);
    expect(r.venues).toHaveLength(1);
    expect(r.venues[0].created).toBe(false);
    expect(r.venues[0].venueId).toBe("v1");
    expect(db.select().from(schema.venues).all()).toHaveLength(1);
  });

  it("matches an existing venue within 150 m", () => {
    seedVenue();
    // ~55 m north
    const r = run([venue({ name: "Totally Different Name", lat: 42.3605, lng: -71.06 })]);
    expect(r.venues[0].created).toBe(false);
    expect(r.venues[0].venueId).toBe("v1");
  });

  it("does not match a venue farther than 150 m with another name", () => {
    seedVenue();
    // ~1.1 km north
    const r = run([venue({ name: "Far Away Park", lat: 42.37, lng: -71.06 })]);
    expect(r.venues[0].created).toBe(true);
    expect(r.venues[0].venueId).not.toBe("v1");
  });

  it("creates a new venue with the extracted data", () => {
    const r = run([
      venue({
        name: "New Pool",
        sports: ["swimming"],
        lat: 42.4,
        lng: -71.1,
        accessType: "members",
        indoor: true,
        surfaceLabel: "tile",
        openingHours: "6 AM - 8 PM",
      }),
    ]);
    expect(r.venues[0].created).toBe(true);
    const rows = db.select().from(schema.venues).all();
    expect(rows).toHaveLength(1);
    const v = rows[0];
    expect(v.id).toBe(r.venues[0].venueId);
    expect(v.name).toBe("New Pool");
    expect(v.sports).toEqual(["swimming"]);
    expect(v.lat).toBe(42.4);
    expect(v.lng).toBe(-71.1);
    expect(v.accessType).toBe("members");
    expect(v.indoor).toBe(true);
    expect(v.surfaceLabel).toBe("tile");
    expect(v.openingHours).toBe("6 AM - 8 PM");
    expect(v.isDemo).toBe(false);
    expect(typeof v.illustration).toBe("string");
    expect(v.illustration.length).toBeGreaterThan(0);
  });

  it("defaults accessType to public and indoor to false", () => {
    run([venue({ name: "Plain Field", lat: 42.4, lng: -71.1 })]);
    const v = db.select().from(schema.venues).all()[0];
    expect(v.accessType).toBe("public");
    expect(v.indoor).toBe(false);
  });

  it("skips a new venue without coordinates and lists its name", () => {
    const r = run([venue({ name: "Ghost Gym" }), venue({ name: "Real Gym", lat: 42.4, lng: -71.1 })]);
    expect(r.skipped).toEqual(["Ghost Gym"]);
    expect(r.venues).toHaveLength(1);
    expect(db.select().from(schema.venues).all().map((v) => v.name)).toEqual(["Real Gym"]);
  });

  it("does not skip an existing venue matched by name even without coordinates", () => {
    seedVenue();
    const r = run([venue()]);
    expect(r.skipped).toEqual([]);
    expect(r.venues[0].created).toBe(false);
  });

  it("inserts facts as ai observations with source metadata and quote", () => {
    seedVenue();
    run([
      venue({
        facts: [
          { field: "surface", value: "yes", confidence: 0.9, quote: "smooth asphalt" },
          { field: "path", value: "no", confidence: 0.8, quote: "steps only" },
        ],
      }),
    ]);
    const obs = db.select().from(schema.observations).all();
    expect(obs).toHaveLength(2);
    for (const o of obs) {
      expect(o.venueId).toBe("v1");
      expect(o.source).toBe("ai");
      expect(o.playerId).toBeNull();
      expect(o.sourceUrl).toBe(META.sourceUrl);
      expect(o.sourceName).toBe(META.sourceName);
      expect(o.observedAt).toBe(NOW.toISOString());
    }
    const surface = obs.find((o) => o.field === "surface")!;
    expect(surface.value).toBe("yes");
    expect(surface.quote).toBe("smooth asphalt");
    expect(obs.find((o) => o.field === "path")!.value).toBe("no");
  });

  it("inserts events with defaults from meta", () => {
    seedVenue();
    run([
      venue({
        events: [
          { title: "Open Run", startsAt: "2026-11-20T23:00:00Z", sport: "basketball" },
          {
            title: "Wheelchair Night",
            startsAt: "2026-11-21T23:00:00Z",
            sport: "basketball",
            url: "https://example.org/event",
            organizer: "Fictional Club",
          },
        ],
      }),
    ]);
    const evs = db.select().from(schema.events).all();
    expect(evs).toHaveLength(2);
    const a = evs.find((e) => e.title === "Open Run")!;
    expect(a.venueId).toBe("v1");
    expect(a.startsAt).toBe("2026-11-20T23:00:00Z");
    expect(a.sport).toBe("basketball");
    expect(a.sourceUrl).toBe(META.sourceUrl);
    expect(a.sourceName).toBe(META.sourceName);
    expect(a.organizerName).toBe(META.sourceName);
    expect(a.foundAt).toBe(NOW.toISOString());
    const b = evs.find((e) => e.title === "Wheelchair Night")!;
    expect(b.sourceUrl).toBe("https://example.org/event");
    expect(b.sourceName).toBe(META.sourceName);
    expect(b.organizerName).toBe("Fictional Club");
  });

  it("returns per-venue counts", () => {
    seedVenue();
    const r = run([
      venue({
        facts: [
          { field: "surface", value: "yes", confidence: 0.9, quote: "q1" },
          { field: "path", value: "yes", confidence: 0.9, quote: "q2" },
          { field: "entrance", value: "yes", confidence: 0.9, quote: "q3" },
        ],
      }),
      venue({ name: "Another", lat: 42.5, lng: -71.2, facts: [{ field: "surface", value: "no", confidence: 0.7, quote: "q4" }] }),
    ]);
    expect(r.venues.map((v) => v.factsAdded)).toEqual([3, 1]);
    expect(r.venues.map((v) => v.created)).toEqual([false, true]);
  });

  it("never writes a player or manager source", () => {
    seedVenue();
    run([
      venue({
        facts: [{ field: "surface", value: "yes", confidence: 0.9, quote: "q" }],
      }),
    ]);
    const sources = db.select().from(schema.observations).all().map((o) => o.source);
    expect(sources.length).toBeGreaterThan(0);
    expect(sources).not.toContain("player");
    expect(sources).not.toContain("manager");
  });

  it("is atomic: a failure leaves the DB unchanged", () => {
    seedVenue();
    const bad = venue({
      name: "Broken",
      lat: 42.5,
      lng: -71.2,
      facts: [{ field: "surface", value: "yes", confidence: 0.9, quote: "q" }],
      events: [{ title: undefined as unknown as string, startsAt: "2026-11-20T23:00:00Z" }],
    });
    expect(() => run([venue({ facts: [{ field: "path", value: "yes", confidence: 0.9, quote: "ok" }] }), bad])).toThrow();
    expect(db.select().from(schema.venues).all()).toHaveLength(1);
    expect(db.select().from(schema.observations).all()).toHaveLength(0);
    expect(db.select().from(schema.events).all()).toHaveLength(0);
  });

  it("contract: accepts a VenueExtraction and returns the documented shape", () => {
    const extraction: VenueExtraction = { venues: [venue({ lat: 1, lng: 1, name: "Shape Venue" })] };
    const r: { venues: { venueId: string; created: boolean; factsAdded: number }[]; skipped: string[] } = saveExtraction(
      db,
      extraction,
      META,
      NOW,
    );
    expect(Array.isArray(r.venues)).toBe(true);
    expect(Array.isArray(r.skipped)).toBe(true);
  });
});
