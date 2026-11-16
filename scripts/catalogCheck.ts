// Checks the Supabase catalog: rows exist and the publishable key cannot write.
import { createClient } from "@supabase/supabase-js";
import * as fs from "fs";
import * as path from "path";

function loadEnv(): void {
  const file = path.resolve(__dirname, "..", ".env");
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

async function main(): Promise<number> {
  loadEnv();
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    console.error("EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be set");
    return 1;
  }
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const count = async (table: string): Promise<number> => {
    const res = await client.from(table).select("*", { count: "exact", head: true });
    if (res.error) {
      console.error(`${table}: ${res.error.message}`);
      return 0;
    }
    return res.count ?? 0;
  };
  const venues = await count("catalog_venues");
  const facts = await count("catalog_facts");
  console.log(`catalog_venues: ${venues}`);
  console.log(`catalog_facts: ${facts}`);
  let refused = false;
  try {
    const res = await client
      .from("catalog_venues")
      .insert({ id: "catalog-check-probe", name: "probe", lat: 0, lng: 0, sports: [] });
    refused = !!res.error;
  } catch {
    refused = true;
  }
  console.log(`write with publishable key refused: ${refused ? "yes" : "no"}`);
  return venues > 0 && facts > 0 && refused ? 0 : 1;
}

main()
  .then((code) => process.exit(code))
  .catch((e) => {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  });
