import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const file = path.join(path.dirname(fileURLToPath(import.meta.url)), "sources.json");
if (!fs.existsSync(file)) {
  console.error("scripts/sources.json is missing");
  process.exit(1);
}
const sources = JSON.parse(fs.readFileSync(file, "utf8"));

async function get(url) {
  const opts = () => ({
    method: "GET",
    redirect: "follow",
    headers: { "User-Agent": "PlayableDemoBot/1.0 (education project)" },
    signal: AbortSignal.timeout(20000),
  });
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, opts());
      if (res.status >= 500 && attempt === 0) continue;
      return String(res.status) && res.status;
    } catch (e) {
      if (attempt === 1) return `ERR ${e?.cause?.code ?? e?.name ?? "network"}`;
    }
  }
  return "ERR";
}

let ok = true;
for (const entry of sources) {
  for (const page of entry.pages ?? []) {
    const status = await get(page.url);
    const good = typeof status === "number" && status < 400;
    if (!good) ok = false;
    console.log(`${status}\t${good ? "OK" : "FAIL"}\t${page.url}`);
  }
}
process.exit(ok ? 0 : 1);
