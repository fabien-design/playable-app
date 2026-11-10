// Mistral chat completions, called from the app (ADR-0004, demo only).
// Only the search sentence is sent: never a name, location, profile or any other personal data.
import { PICTOGRAMS, SPORTS } from "@/domain/catalog";
import { DAYS, GAZETTEER, type SearchFilters } from "@/domain/search";

import { parseFilters } from "./searchFilters";

export const MISTRAL_URL = "https://api.mistral.ai/v1/chat/completions";
export const MISTRAL_MODEL = "mistral-small-latest";
const TIMEOUT_MS = 8000;
const RETRY_DELAY_MS = 1200;

export const SYSTEM_PROMPT = `You turn one sentence from a Player looking for a place to play sports in the Boston area into JSON search filters.
Reply with one JSON object only, no text around it. Leave out any key the sentence does not ask for.
Keys and allowed values:
- "sports": array of ${SPORTS.map((s) => `"${s.key}"`).join(", ")}. A "court" with no sport named means ["basketball","tennis"]. "hoops" is basketball.
- "lit": true if they want lights (lit, lights, tonight, evening).
- "openNow": true for "open now".
- "day": one of ${DAYS.map((d) => `"${d}"`).join(", ")}. "tonight" is "today".
- "openAfter": "HH:MM" in 24-hour time for "after 7 pm" (→ "19:00"), "after 18h" (→ "18:00"). "after 8" with no am/pm means the evening.
- "accessibility": array of ${PICTOGRAMS.map((p) => `"${p.key}" (${p.label})`).join(", ")}. "wheelchair accessible" means ["path","entrance","surface"]. "wheelchair basketball" is a sport, not an accessibility need.
- "near": "me", "home" or "work" ("near work", "close to the office" → "work").
- "nearPlace": a neighborhood or town, one of ${GAZETTEER.map((p) => `"${p.name}"`).join(", ")}.
- "maxDistanceMi": number of miles for "within 2 miles".
- "freeOnly", "indoor" (false for outdoor), "wantsGroup" (pick-up, a group, people to play with), "beginnerFriendly", "adaptive": booleans.
Only extract what is asked. Never decide whether a place is accessible.`;

export class MistralError extends Error {
  constructor(
    public readonly reason: "no-key" | "timeout" | "http" | "rate-limited" | "invalid" | "network",
    message?: string,
  ) {
    super(message ?? reason);
    this.name = "MistralError";
  }
}

export type MistralDeps = {
  fetch?: typeof fetch;
  apiKey?: string;
  timeoutMs?: number;
  retryDelayMs?: number;
};

const cache = new Map<string, SearchFilters>();

export function clearMistralCache() {
  cache.clear();
}

export function hasMistralKey(): boolean {
  return Boolean(process.env.EXPO_PUBLIC_MISTRAL_API_KEY);
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function post(sentence: string, key: string, deps: Required<Omit<MistralDeps, "apiKey">>): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), deps.timeoutMs);
  try {
    return await deps.fetch(MISTRAL_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: MISTRAL_MODEL,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: sentence },
        ],
      }),
      signal: controller.signal,
    });
  } catch (e) {
    if (controller.signal.aborted) throw new MistralError("timeout");
    throw new MistralError("network", e instanceof Error ? e.message : String(e));
  } finally {
    clearTimeout(timer);
  }
}

/** Filters for a sentence, from Mistral. Throws MistralError on any problem (the caller falls back). */
export async function mistralParse(sentence: string, deps: MistralDeps = {}): Promise<SearchFilters> {
  // Read exactly `process.env.EXPO_PUBLIC_…` so Expo can inline it at build time.
  const key = deps.apiKey ?? process.env.EXPO_PUBLIC_MISTRAL_API_KEY;
  if (!key) throw new MistralError("no-key");

  const cacheKey = sentence.trim().toLowerCase();
  const hit = cache.get(cacheKey);
  if (hit) return hit;

  const d = {
    fetch: deps.fetch ?? fetch,
    timeoutMs: deps.timeoutMs ?? TIMEOUT_MS,
    retryDelayMs: deps.retryDelayMs ?? RETRY_DELAY_MS,
  };

  let res = await post(sentence.trim(), key, d);
  if (res.status === 429) {
    // Free tier ≈ 1 request/second: one retry.
    await wait(d.retryDelayMs);
    res = await post(sentence.trim(), key, d);
    if (res.status === 429) throw new MistralError("rate-limited");
  }
  if (!res.ok) throw new MistralError("http", `HTTP ${res.status}`);

  let filters: SearchFilters | null = null;
  try {
    const body = (await res.json()) as { choices?: { message?: { content?: unknown } }[] };
    const content = body.choices?.[0]?.message?.content;
    filters = typeof content === "string" ? parseFilters(JSON.parse(content)) : null;
  } catch {
    filters = null;
  }
  if (!filters) throw new MistralError("invalid");

  cache.set(cacheKey, filters);
  return filters;
}
