// Google Gemini generateContent, called from the app (ADR-0006, demo only).
// Only the search sentence is sent, capped and scrubbed of personal data (src/domain/redact.ts).
import { prepareForAi } from "@/domain/redact";
import type { SearchFilters } from "@/domain/search";

import { logAi } from "./log";
import { SYSTEM_PROMPT } from "./prompt";
import { parseFilters } from "./searchFilters";

/** Free tier in the Gemini API. Override with EXPO_PUBLIC_GEMINI_MODEL. */
export const DEFAULT_GEMINI_MODEL = "gemini-3.1-flash-lite";
/** Tried when the main model stays overloaded. Override with EXPO_PUBLIC_GEMINI_FALLBACK_MODEL. */
export const DEFAULT_FALLBACK_MODEL = "gemini-3-flash-preview";
/** Whole AI call, retries and fallback model included: past this the offline parser answers. */
const BUDGET_MS = 10_000;
const ATTEMPT_TIMEOUT_MS = 8000;
const RETRY_DELAY_MS = 1200;
/** Overloaded or rate-limited: worth one more try. */
const TRANSIENT = new Set([429, 500, 502, 503, 504]);

export const geminiUrl = (model: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

export class AiError extends Error {
  constructor(
    public readonly reason: "no-key" | "timeout" | "http" | "rate-limited" | "overloaded" | "invalid" | "network" | "empty",
    message?: string,
  ) {
    super(message ?? reason);
    this.name = "AiError";
  }
}

export type AiDeps = {
  fetch?: typeof fetch;
  apiKey?: string;
  model?: string;
  fallbackModel?: string;
  timeoutMs?: number;
  retryDelayMs?: number;
  budgetMs?: number;
};

const cache = new Map<string, SearchFilters>();

export function clearAiCache() {
  cache.clear();
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function post(sentence: string, model: string, key: string, timeoutMs: number, doFetch: typeof fetch): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await doFetch(geminiUrl(model), {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts: [{ text: sentence }] }],
        generationConfig: { temperature: 0, responseMimeType: "application/json" },
      }),
      signal: controller.signal,
    });
  } catch (e) {
    if (controller.signal.aborted) throw new AiError("timeout");
    throw new AiError("network", e instanceof Error ? e.message : String(e));
  } finally {
    clearTimeout(timer);
  }
}

type GeminiBody = { candidates?: { content?: { parts?: { text?: unknown; thought?: boolean }[] } }[] };

/** The model's answer text, skipping any "thought" parts. */
function answerText(body: GeminiBody): string | null {
  const parts = body.candidates?.[0]?.content?.parts ?? [];
  const text = parts
    .filter((p) => !p.thought && typeof p.text === "string")
    .map((p) => p.text as string)
    .join("");
  return text || null;
}

/** Gemini's own error message from a failed response, if any (e.g. "models/x is not found"). */
async function errorMessage(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: { status?: string; message?: string } };
    return [body.error?.status, body.error?.message].filter(Boolean).join(": ").slice(0, 300);
  } catch {
    return "";
  }
}

/**
 * Filters for a sentence, from Gemini. Throws AiError on any problem (the caller falls back).
 * Main model, one retry if overloaded/rate-limited, then the fallback model, all within the budget.
 * Every call is logged (never the key).
 */
export async function aiParse(sentence: string, deps: AiDeps = {}): Promise<SearchFilters> {
  const started = Date.now();
  const budget = deps.budgetMs ?? BUDGET_MS;
  const prepared = prepareForAi(sentence);
  const text = prepared.text;
  const model = deps.model ?? (process.env.EXPO_PUBLIC_GEMINI_MODEL || DEFAULT_GEMINI_MODEL);
  const fallback = deps.fallbackModel ?? (process.env.EXPO_PUBLIC_GEMINI_FALLBACK_MODEL || DEFAULT_FALLBACK_MODEL);
  const models: string[] = [];
  let httpStatus: number | undefined;
  let rawAnswer: string | undefined;

  const base = () => ({
    kind: "ai-call" as const,
    model: models[models.length - 1] ?? model,
    modelsTried: models,
    sentence: text,
    redacted: prepared.redacted,
    truncated: prepared.truncated,
    durationMs: Date.now() - started,
    attempts: models.length,
  });
  const fail = (err: AiError): never => {
    logAi({ ...base(), outcome: "error", httpStatus, rawAnswer, error: `${err.reason}: ${err.message}` });
    throw err;
  };

  // Read exactly `process.env.EXPO_PUBLIC_…` so Expo can inline it at build time.
  const key = deps.apiKey ?? process.env.EXPO_PUBLIC_GEMINI_API_KEY;
  if (!key) return fail(new AiError("no-key", "no EXPO_PUBLIC_GEMINI_API_KEY in .env"));
  if (!text) return fail(new AiError("empty", "nothing to send"));

  const cacheKey = text.toLowerCase();
  const hit = cache.get(cacheKey);
  if (hit) {
    logAi({ ...base(), outcome: "cache", durationMs: 0, filters: hit });
    return hit;
  }

  const doFetch = deps.fetch ?? fetch;
  const remaining = () => budget - (Date.now() - started);
  const send = async (m: string): Promise<Response> => {
    const left = remaining();
    if (left < 500) return fail(new AiError("timeout", `over the ${budget} ms budget`));
    models.push(m);
    try {
      const res = await post(text, m, key, Math.min(deps.timeoutMs ?? ATTEMPT_TIMEOUT_MS, left), doFetch);
      httpStatus = res.status;
      return res;
    } catch (e) {
      return fail(e instanceof AiError ? e : new AiError("network", String(e)));
    }
  };

  // Main model, then one retry after a pause, then the fallback model.
  const plan = [model, model, ...(fallback && fallback !== model ? [fallback] : [])];
  let res = await send(plan[0]);
  for (let i = 1; i < plan.length && TRANSIENT.has(res.status); i++) {
    if (i === 1) await wait(Math.min(deps.retryDelayMs ?? RETRY_DELAY_MS, Math.max(0, remaining() - 500)));
    res = await send(plan[i]);
  }
  if (!res.ok) {
    const reason = res.status === 429 ? "rate-limited" : res.status >= 500 ? "overloaded" : "http";
    return fail(new AiError(reason, `HTTP ${res.status} ${await errorMessage(res)}`.trim()));
  }

  let filters: SearchFilters | null = null;
  try {
    rawAnswer = answerText((await res.json()) as GeminiBody) ?? undefined;
    filters = rawAnswer ? parseFilters(JSON.parse(rawAnswer)) : null;
  } catch {
    filters = null;
  }
  if (!filters) return fail(new AiError("invalid", rawAnswer ? "answer is not valid filters JSON" : "empty answer"));

  cache.set(cacheKey, filters);
  logAi({ ...base(), outcome: "ok", httpStatus, rawAnswer, filters });
  return filters;
}
