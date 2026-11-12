/** @jest-environment node */
import { drizzle, type SQLJsDatabase } from "drizzle-orm/sql-js";
import { migrate } from "drizzle-orm/sql-js/migrator";
import { eq } from "drizzle-orm";
import initSqlJs from "sql.js";

import { extractFromText } from "@/ai/extract";
import { clearAiCache } from "@/ai/gemini";
import { htmlToText } from "@/ai/sourceText";
import { meetsNeeds, venueConfidenceSummary } from "@/domain/confidence";
import { statusSourceText } from "@/domain/venueText";
import * as schema from "@/db/schema";

const PAGE =
  "<h1>Test Courts</h1><script>x</script><p>The court has a smooth asphalt surface.</p><p>An accessible route leads from the street to the courts.</p><p>Open daily 6 AM to 10 PM.</p><p>The courts are maintained by the city parks crew every week, with new nets installed each spring and lines repainted every summer for the community leagues.</p>";
const URL_ = "https://www.boston.gov/test";
const NOW = new Date("2026-11-10T14:00:00Z");

const reply = (content: unknown) =>
  ({
    ok: true,
    status: 200,
    json: async () => ({ candidates: [{ content: { role: "model", parts: [{ text: JSON.stringify(content) }] } }] }),
  }) as unknown as Response;

const answer = {
  venues: [
    {
      name: "Test Courts",
      sports: ["basketball"],
      facts: [
        { field: "surface", value: "yes", confidence: 0.9, quote: "smooth asphalt surface" },
        { field: "path", value: "yes", confidence: 0.9, quote: "An accessible route leads from the street" },
        { field: "entrance", value: "yes", confidence: 0.9, quote: "invented quote not on the page" },
      ],
      events: [],
    },
  ],
};

let db: SQLJsDatabase<typeof schema>;
beforeEach(async () => {
  clearAiCache();
  const SQL = await initSqlJs();
  db = drizzle(new SQL.Database(), { schema });
  migrate(db, { migrationsFolder: "src/db/migrations" });
});

describe("AI core: page -> text -> extraction -> observations -> confidence", () => {
  it("keeps quoted facts as AI evidence that never counts as accessible", async () => {
    const text = htmlToText(PAGE);
    expect(text.includes("smooth asphalt surface")).toBe(true);
    expect(text.includes("x</") || /\bx\b/.test(text)).toBe(false);

    const fetch = jest.fn().mockResolvedValue(reply(answer));
    const ex = await extractFromText(text, { sourceUrl: URL_, sourceName: "boston.gov" }, { apiKey: "k", fetch });
    expect(ex.venues.length).toBe(1);
    const facts = ex.venues[0].facts;
    expect(facts.map((f) => f.field).sort()).toEqual(["path", "surface"]);
    expect(facts.some((f) => f.field === "entrance")).toBe(false);

    const nowIso = NOW.toISOString();
    db.insert(schema.venues)
      .values({
        id: "v1", name: "Test Courts", sports: ["basketball"], lat: 42.3, lng: -71.0, city: "Boston",
        neighborhood: "Test", accessType: "public", illustration: "court" as never,
      })
      .run();
    facts.forEach((f, i) =>
      db.insert(schema.observations)
        .values({
          id: `o${i}`, venueId: "v1", field: f.field, value: f.value as never, source: "ai",
          observedAt: nowIso, sourceUrl: URL_, sourceName: "boston.gov", quote: f.quote,
        })
        .run(),
    );

    const rows = db.select().from(schema.observations).where(eq(schema.observations.venueId, "v1")).all();
    expect(rows.length).toBe(2);
    expect(rows.every((r) => r.source === "ai" && r.sourceUrl === URL_ && r.sourceName === "boston.gov")).toBe(true);
    expect(rows.find((r) => r.field === "surface")!.quote).toBe("smooth asphalt surface");
    expect(rows.find((r) => r.field === "path")!.quote).toBe("An accessible route leads from the street");

    const s = venueConfidenceSummary(rows, NOW);
    for (const k of ["surface", "path"] as const) {
      expect(s.pictograms[k].state).toBe("yes");
      expect(s.pictograms[k].estimated).toBe(true);
      expect(s.pictograms[k].verified).toBe(false);
    }
    expect(statusSourceText(s.pictograms.surface, NOW)).toBe("Estimated by AI from boston.gov");
    expect(meetsNeeds(s.pictograms, ["path", "entrance", "surface"])).toBe(false);
  });
});
