/** @jest-environment node */
import * as fs from "fs";
import * as path from "path";

const root = path.resolve(__dirname, "../..");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));

// async-storage was NOT in package.json at HEAD (checked via git show HEAD:package.json).
const ASYNC_STORAGE_PRESENT_BEFORE = false;

describe("supabase dependencies", () => {
  it("lists @supabase/supabase-js in dependencies", () => {
    expect(Boolean(pkg.dependencies?.["@supabase/supabase-js"])).toBe(true);
  });

  it("lists react-native-url-polyfill in dependencies", () => {
    expect(Boolean(pkg.dependencies?.["react-native-url-polyfill"])).toBe(true);
  });

  it("lists @electric-sql/pglite in devDependencies", () => {
    expect(Boolean(pkg.devDependencies?.["@electric-sql/pglite"])).toBe(true);
  });

  it("has a catalog:check script running tsx scripts/catalogCheck.ts", () => {
    expect(pkg.scripts?.["catalog:check"] === "tsx scripts/catalogCheck.ts").toBe(true);
  });

  it.each(["@supabase/supabase-js", "react-native-url-polyfill/auto", "@electric-sql/pglite"])(
    "resolves %s",
    (name) => {
      let ok = false;
      try {
        require.resolve(name);
        ok = true;
      } catch {
        ok = false;
      }
      expect(ok).toBe(true);
    },
  );

  it("exports createClient as a function from @supabase/supabase-js", () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("@supabase/supabase-js");
    expect(typeof mod.createClient === "function").toBe(true);
  });

  it("does not add async-storage just for Supabase", () => {
    const present = Boolean(pkg.dependencies?.["@react-native-async-storage/async-storage"]);
    expect(present === ASYNC_STORAGE_PRESENT_BEFORE).toBe(true);
  });
});
