// Google Gemini generateContent, called from the app (ADR-0006, demo only).
// Only the search sentence is sent: never a name, location, profile or any other personal data.
import type { SearchFilters } from "@/domain/search";

import { logAi } from "./log";
import { SYSTEM_PROMPT } from "./prompt";
import { parseFilters } from "./searchFilters";

/** Has a free tier in the Gemini API. Override with EXPO_PUBLIC_GEMINI_MODEL if Google retires it. */
export const DEFAULT_GEMINI_MODEL = "gemini-3.1-flash-lite";
const TIMEOUT_MS = 8000;
const RETRY_DELAY_MS = 1200;

export const geminiUrl = (model: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

export class AiError extends Error {
  constructor(
    public readonly reason: "no-key" | "timeout" | "http" | "rate-limited" | "invalid" | "network",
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
  timeoutMs?: number;
  retryDelayMs?: number;
};

const cache = new Map<string, SearchFilters>();

export function clearAiCache() {
  cache.clear();
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Resolved = { fetch: typeof fetch; key: string; model: string; timeoutMs: number };

async function post(sentence: string, d: Resolved): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), d.timeoutMs);
  try {
    return await d.fetch(geminiUrl(d.model), {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": d.key },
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

/** Filters for a sentence, from Gemini. Throws AiError on any problem (the caller falls back). Every call is logged. */
export async function aiParse(sentence: string, deps: AiDeps = {}): Promise<SearchFilters> {
  const started = Date.now();
  const text = sentence.trim();
  const model = deps.model ?? (process.env.EXPO_PUBLIC_GEMINI_MODEL || DEFAULT_GEMINI_MODEL);
  let attempts = 0;
  let httpStatus: number | undefined;
  let rawAnswer: string | undefined;

  const fail = (err: AiError): never => {
    logAi({ kind: "ai-call", model, sentence: text, outcome: "error", durationMs: Date.now() - started, attempts, httpStatus, rawAnswer, error: `${err.reason}: ${err.message}` });
    throw err;
  };

  // Read exactly `process.env.EXPO_PUBLIC_…` so Expo can inline it at build time.
  const key = deps.apiKey ?? process.env.EXPO_PUBLIC_GEMINI_API_KEY;
  if (!key) return fail(new AiError("no-key", "no EXPO_PUBLIC_GEMINI_API_KEY in .env"));

  const cacheKey = text.toLowerCase();
  const hit = cache.get(cacheKey);
  if (hit) {
    logAi({ kind: "ai-call", model, sentence: text, outcome: "cache", durationMs: 0, attempts: 0, filters: hit });
    return hit;
  }

  const d: Resolved = { fetch: deps.fetch ?? fetch, key, model, timeoutMs: deps.timeoutMs ?? TIMEOUT_MS };
  const send = async () => {
    attempts++;
    try {
      const res = await post(text, d);
      httpStatus = res.status;
      return res;
    } catch (e) {
      return fail(e instanceof AiError ? e : new AiError("network", String(e)));
    }
  };

  let res = await send();
  if (res.status === 429) {
    // Free tier rate limits: one retry.
    await wait(deps.retryDelayMs ?? RETRY_DELAY_MS);
    res = await send();
    if (res.status === 429) return fail(new AiError("rate-limited", `HTTP 429 ${await errorMessage(res)}`.trim()));
  }
  if (!res.ok) return fail(new AiError("http", `HTTP ${res.status} ${await errorMessage(res)}`.trim()));

  let filters: SearchFilters | null = null;
  try {
    rawAnswer = answerText((await res.json()) as GeminiBody) ?? undefined;
    filters = rawAnswer ? parseFilters(JSON.parse(rawAnswer)) : null;
  } catch {
    filters = null;
  }
  if (!filters) return fail(new AiError("invalid", rawAnswer ? "answer is not valid filters JSON" : "empty answer"));

  cache.set(cacheKey, filters);
  logAi({ kind: "ai-call", model, sentence: text, outcome: "ok", durationMs: Date.now() - started, attempts, httpStatus, rawAnswer, filters });
  return filters;
}
