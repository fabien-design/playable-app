// Search entry point for screens: Gemini first, the rule-based parser as fallback (ADR-0006).
import { aiParse, AiError, type AiDeps } from "@/ai/gemini";
import { logAi } from "@/ai/log";
import { parseQuery } from "@/domain/queryParser";
import type { SearchFilters } from "@/domain/search";

export type ParsedSearch = { filters: SearchFilters; parser: "ai" | "offline" };

/** Never throws: no key, no network, a timeout or invalid output all fall back to the offline parser. Logged. */
export async function parseSearch(sentence: string, deps?: AiDeps): Promise<ParsedSearch> {
  const started = Date.now();
  let result: ParsedSearch;
  let fallbackReason: string | undefined;
  try {
    result = { filters: await aiParse(sentence, deps), parser: "ai" };
  } catch (e) {
    fallbackReason = e instanceof AiError ? e.reason : "unexpected error";
    result = { filters: parseQuery(sentence), parser: "offline" };
  }
  logAi({ kind: "search", sentence: sentence.trim(), parser: result.parser, fallbackReason, filters: result.filters, durationMs: Date.now() - started });
  return result;
}

export const EXAMPLE_SEARCHES = [
  "lit court open after 8 pm, wheelchair accessible, near work",
  "pickup basketball in Cambridge after 18h",
  "wheelchair basketball for beginners",
  "quiet tennis court with an accessible restroom",
];
