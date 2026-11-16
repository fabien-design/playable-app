/** @jest-environment node */
import { eq } from "drizzle-orm";
import { drizzle, type SQLJsDatabase } from "drizzle-orm/sql-js";
import { migrate } from "drizzle-orm/sql-js/migrator";
import initSqlJs from "sql.js";

import type { VenueExtraction } from "@/ai/extraction";
import { saveExtraction } from "@/data/ingest";
import * as schema from "@/db/schema";
import { seedDatabase } from "@/db/seed";
import venuesJson from "@/db/seed/ai/venues.json";
import { meetsNeeds, venueConfidenceSummary } from "@/domain/confidence";
import { parseQuery } from "@/domain/queryParser";
import { rankVenues, type RankableVenue } from "@/domain/ranking";
import { parseHours } from "@/domain/hours";
import { statusSourceText } from "@/domain/venueText";

jest.mock("@/db/client", () => ({ db: {} }));

const NOW = new Date("2026-11-16T14:00:00Z");
const URL_ = "https://app.tenniscity.org/city/Boston_MA";

let db: SQLJsDatabase<typeof schema>;
beforeAll(async () => {
  const SQL = await initSqlJs();
  db = drizzle(new SQL.Database(), { schema });
  migrate(db, { migrationsFolder: "src/db/migrations" });
  seedDatabase(db as never, NOW);
});

const obsOf = (id: string) => db.select().from(schema.observations).where(eq(schema.observations.venueId, id)).all();
const summaries = () => {
  const rows = db.select().from(schema.observations).all();
  return db.select().from(schema.venues).all().map((v) => ({
    v,
    summary: venueConfidenceSummary(rows.filter((o) => o.venueId === v.id), NOW),
  }));
};

describe("end to end: seed -> confidence -> search -> accessibility -> ingest", () => {
  it("1. seeds every venues.json id plus the 30 fictional (demo) venues", () => {
    const rows = db.select().from(schema.venues).all();
    const ids = new Set(rows.map((v) => v.id));
    const jsonIds = (venuesJson as { venues: { id: string }[] }).venues.map((v) => v.id);
    expect(jsonIds.every((id) => ids.has(id))).toBe(true);
    expect(rows.length).toBe(jsonIds.length + 30);
    expect(rows.filter((v) => v.name.endsWith(" (demo)")).length).toBe(30);
  });

  it("2. boston-common lighting is estimated by AI with its source kept", () => {
    const s = summaries().find((x) => x.v.id === "boston-common")!.summary;
    const l = s.pictograms.lighting;
    expect(l.state).toBe("yes");
    expect(l.estimated).toBe(true);
    expect(l.verified).toBe(false);
    expect(l.topSource).toBe("ai");
    expect(statusSourceText(l, NOW).includes("Estimated by AI")).toBe(true);
    const ai = obsOf("boston-common").find((o) => o.source === "ai")!;
    expect(ai.sourceUrl).toBe(URL_);
    expect(!!ai.quote && ai.quote.length > 0).toBe(true);
  });

  it("3. a basketball search near downtown returns results with reasons", () => {
    const groups = db.select().from(schema.groups).all();
    const venues: RankableVenue[] = summaries().map(({ v, summary }) => ({
      id: v.id, name: v.name, sports: v.sports, lat: v.lat, lng: v.lng, accessType: v.accessType,
      indoor: v.indoor, schedule: parseHours(v.openingHours), summary,
      groups: groups.filter((g) => g.venueId === v.id && !g.cancelled),
    }));
    const results = rankVenues(venues, parseQuery("basketball court near me"), {
      origin: { lat: 42.3601, lng: -71.0589 }, needs: [], now: NOW,
    });
    expect(results.length >= 1).toBe(true);
    expect(results[0].reasons.length >= 1).toBe(true);
  });

  it("4. no real venue is accessible on AI or demo data alone", () => {
    const jsonIds = new Set((venuesJson as { venues: { id: string }[] }).venues.map((v) => v.id));
    expect(summaries().filter(({ v }) => jsonIds.has(v.id)).every(({ summary }) => meetsNeeds(summary.pictograms, ["path", "entrance", "surface"]) === false)).toBe(true);
  });

  it("4b. at least one fictional (demo) venue meets path, entrance and surface", () => {
    const ok = summaries().some(
      ({ v, summary }) => v.name.endsWith(" (demo)") && meetsNeeds(summary.pictograms, ["path", "entrance", "surface"]) === true,
    );
    expect(ok).toBe(true);
  });

  it("5. saving an extraction for an existing venue adds AI observations", () => {
    const name = (venuesJson as { venues: { id: string; name: string }[] }).venues.find((v) => v.id === "boston-common")!.name;
    const before = obsOf("boston-common").length;
    const extraction: VenueExtraction = {
      venues: [{
        name, sports: ["basketball"],
        facts: [
          { field: "surface", value: "yes", confidence: 0.8, quote: "smooth surface" },
          { field: "path", value: "partial", confidence: 0.7, quote: "some steps" },
        ],
        events: [],
      }],
    };
    const r = saveExtraction(db as never, extraction, { sourceUrl: "https://example.org/e2e", sourceName: "example.org" }, NOW);
    expect(r.venues[0].created).toBe(false);
    expect(r.venues[0].factsAdded).toBe(2);
    const added = obsOf("boston-common").filter((o) => o.sourceUrl === "https://example.org/e2e");
    expect(obsOf("boston-common").length).toBe(before + 2);
    expect(added.length === 2 && added.every((o) => o.source === "ai")).toBe(true);
  });
});
