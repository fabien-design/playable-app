/**
 * @jest-environment node
 */
import { eq } from "drizzle-orm";
import { drizzle, type SQLJsDatabase } from "drizzle-orm/sql-js";
import { migrate } from "drizzle-orm/sql-js/migrator";
import fs from "fs";
import initSqlJs from "sql.js";

import * as schema from "@/db/schema";

const readJson = (p: string) => JSON.parse(fs.readFileSync(p, "utf8"));
let db: SQLJsDatabase<typeof schema>;

beforeEach(async () => {
  const SQL = await initSqlJs();
  db = drizzle(new SQL.Database(), { schema });
  migrate(db, { migrationsFolder: "src/db/migrations" });
  db.insert(schema.players).values({ id: "p1", name: "P", initials: "P" }).run();
  db.insert(schema.venues)
    .values({ id: "v1", name: "V", sports: ["basketball"], lat: 1, lng: 2, city: "Boston", neighborhood: "N", accessType: "public", illustration: "gym" } as never)
    .run();
});

const columns = () => db.all<{ name: string; type: string; notnull: number }>("PRAGMA table_info(observations)" as never);
const col = (name: string) => columns().find((c) => c.name === name);
const base = { venueId: "v1", field: "hours", value: "yes", source: "osm", observedAt: "2026-11-10T14:00:00Z" } as const;
const read = (id: string) => db.select().from(schema.observations).where(eq(schema.observations.id, id)).get() as Record<string, unknown>;

describe("observations evidence columns", () => {
  it.each(["source_url", "source_name", "quote"])("column %s exists", (name) => {
    expect(col(name) !== undefined).toBe(true);
  });
  it.each(["source_url", "source_name", "quote"])("column %s is TEXT", (name) => {
    expect(col(name)?.type.toUpperCase() === "TEXT").toBe(true);
  });
  it.each(["source_url", "source_name", "quote"])("column %s is nullable", (name) => {
    expect(col(name)?.notnull === 0).toBe(true);
  });

  it("round-trips sourceUrl, sourceName and quote", () => {
    db.insert(schema.observations)
      .values({ id: "o1", ...base, sourceUrl: "https://x.test/a", sourceName: "X", quote: "Ramp at door" } as never)
      .run();
    const r = read("o1");
    expect([r.sourceUrl, r.sourceName, r.quote]).toEqual(["https://x.test/a", "X", "Ramp at door"]);
  });

  it("reads null when the evidence fields are omitted", () => {
    db.insert(schema.observations).values({ id: "o2", ...base } as never).run();
    const r = read("o2");
    expect([r.sourceUrl, r.sourceName, r.quote]).toEqual([null, null, null]);
  });
});

describe("project config", () => {
  it("package.json script ingest runs tsx scripts/ingest.ts", () => {
    expect(readJson("package.json").scripts?.ingest === "tsx scripts/ingest.ts").toBe(true);
  });
  it("tsx is a devDependency", () => {
    expect("tsx" in (readJson("package.json").devDependencies ?? {})).toBe(true);
  });
  it("expo-image-picker is a dependency", () => {
    expect("expo-image-picker" in (readJson("package.json").dependencies ?? {})).toBe(true);
  });
  it("app.json declares expo-image-picker with a photosPermission", () => {
    const plugins: unknown[] = readJson("app.json").expo.plugins ?? [];
    const entry = plugins.find((p) => Array.isArray(p) && p[0] === "expo-image-picker") as [string, { photosPermission?: unknown }] | undefined;
    expect(typeof entry?.[1]?.photosPermission === "string" && (entry[1].photosPermission as string).length > 0).toBe(true);
  });
  it("tsconfig types include jest", () => {
    expect((readJson("tsconfig.json").compilerOptions?.types ?? []).includes("jest")).toBe(true);
  });
  it("tsconfig types include node", () => {
    expect((readJson("tsconfig.json").compilerOptions?.types ?? []).includes("node")).toBe(true);
  });
});
