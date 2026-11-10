// Search entry point for screens: Gemini first, the rule-based parser as fallback (ADR-0006).
import { aiParse, type AiDeps } from "@/ai/gemini";
import { parseQuery } from "@/domain/queryParser";
import type { SearchFilters } from "@/domain/search";

export type ParsedSearch = { filters: SearchFilters; parser: "ai" | "offline" };

/** Never throws: no key, no network, a timeout or invalid output all fall back to the offline parser. */
export async function parseSearch(sentence: string, deps?: AiDeps): Promise<ParsedSearch> {
  try {
    return { filters: await aiParse(sentence, deps), parser: "ai" };
  } catch {
    return { filters: parseQuery(sentence), parser: "offline" };
  }
}

export const EXAMPLE_SEARCHES = [
  "lit court open after 8 pm, wheelchair accessible, near work",
  "pickup basketball in Cambridge after 18h",
  "wheelchair basketball for beginners",
  "quiet tennis court with an accessible restroom",
];
