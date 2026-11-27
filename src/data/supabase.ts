// Read-only Supabase catalog client (publishable key only, ADR-0009).
import "react-native-url-polyfill/auto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cached: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  if (!cached) {
    cached = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }
  return cached;
}

export async function fetchCatalogFromSupabase(
  client: SupabaseClient,
): Promise<{ venues: unknown[]; facts: unknown[] }> {
  const v = await client.from("catalog_venues").select("*");
  if (v.error) throw v.error;
  const f = await client.from("catalog_facts").select("*");
  if (f.error) throw f.error;
  return { venues: v.data ?? [], facts: f.data ?? [] };
}
