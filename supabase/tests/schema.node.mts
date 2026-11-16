import { test, describe, before, afterEach } from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const MIGRATION = new URL("../migrations/20261116000000_catalog.sql", import.meta.url);

let db: PGlite;

const VENUE = `insert into catalog_venues(id,name,lat,lng,sports) values ('v1','Court',42.3,-71.0,array['basketball'])`;
const fact = () =>
  `insert into catalog_facts(venue_id,field,value,quote,source_url,source_name,method,observed_at) values ('v1','ramp','yes','has ramp','https://x.test/a','X','ai',now())`;

async function rejects(sql: string) {
  await assert.rejects(db.exec(sql));
}

before(async () => {
  db = await PGlite.create();
  await db.exec(
    `create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
     grant usage on schema public to anon, authenticated, service_role;`,
  );
  await db.exec(fs.readFileSync(MIGRATION, "utf8"));
});

describe("catalog schema", () => {
  const cols: Record<string, string[]> = {
    catalog_venues: ["id","name","address","lat","lng","sports","access_type","indoor","opening_hours","first_seen_at","last_seen_at","not_seen_since","updated_at"],
    catalog_facts: ["id","venue_id","field","value","quote","source_url","source_name","method","observed_at"],
    catalog_pages: ["url","kind","last_fetched_at","status"],
  };

  for (const [table, expected] of Object.entries(cols)) {
    test(`table ${table} exists with expected columns`, async () => {
      const r = await db.query<{ column_name: string }>(
        `select column_name from information_schema.columns where table_schema='public' and table_name='${table}'`,
      );
      const names = r.rows.map((x) => x.column_name);
      for (const c of expected) assert.ok(names.includes(c), `missing ${c}`);
    });
  }

  test("row level security is enabled on all three tables", async () => {
    const r = await db.query<{ relrowsecurity: boolean }>(
      `select relname, relrowsecurity from pg_class where relname in ('catalog_venues','catalog_facts','catalog_pages')`,
    );
    assert.equal(r.rows.length, 3);
    for (const row of r.rows) assert.equal(row.relrowsecurity, true);
  });

  describe("access by role", () => {
    before(async () => {
      await db.exec(VENUE);
      await db.exec(fact());
      await db.exec(`insert into catalog_pages(url,kind,status) values ('https://x.test/a','list',200)`);
    });
    afterEach(async () => {
      await db.exec("reset role");
    });

    test("anon can read catalog_venues and catalog_facts", async () => {
      await db.exec("set role anon");
      assert.equal((await db.query("select * from catalog_venues")).rows.length, 1);
      assert.equal((await db.query("select * from catalog_facts")).rows.length, 1);
    });

    test("anon cannot read catalog_pages", async () => {
      await db.exec("set role anon");
      let rows = 0;
      try {
        rows = (await db.query("select * from catalog_pages")).rows.length;
      } catch {
        rows = 0;
      }
      assert.equal(rows, 0);
    });

    for (const table of ["catalog_venues", "catalog_facts"]) {
      const v = table === "catalog_venues";
      const stmts: Record<string, string> = {
        insert: v ? `insert into catalog_venues(id,name,lat,lng,sports) values ('v2','N',1,1,array['x'])` : fact(),
        update: `update ${table} set ${v ? "name='hacked'" : "quote='hacked'"}`,
        delete: `delete from ${table}`,
      };
      for (const [op, stmt] of Object.entries(stmts)) {
        test(`anon ${op} on ${table} is rejected`, async () => {
          await db.exec("set role anon");
          await rejects(stmt);
        });
      }
    }
  });

  describe("constraints", () => {
    test("rejects fact value 'maybe'", async () => {
      await rejects(`insert into catalog_facts(venue_id,field,value,quote,source_url,source_name,method,observed_at) values ('v1','f1','maybe','q','https://x.test/b','X','ai',now())`);
    });
    test("rejects fact method 'guess'", async () => {
      await rejects(`insert into catalog_facts(venue_id,field,value,quote,source_url,source_name,method,observed_at) values ('v1','f2','yes','q','https://x.test/c','X','guess',now())`);
    });
    test("rejects duplicate (venue_id, field, source_url)", async () => {
      await rejects(fact());
    });
    test("deleting a venue cascades its facts", async () => {
      await db.exec(`delete from catalog_venues where id='v1'`);
      const r = await db.query<{ n: number }>(`select count(*)::int as n from catalog_facts`);
      assert.equal(r.rows[0].n, 0);
    });
  });
});
