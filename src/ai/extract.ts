// Venue extraction from a web page text or a photo, via Gemini generateContent (same conventions as gemini.ts).
import { redactPersonalData } from "@/domain/redact";

import { buildExtractionPrompt, parseExtraction, type VenueExtraction } from "./extraction";
import { AiError, DEFAULT_FALLBACK_MODEL, DEFAULT_GEMINI_MODEL, geminiUrl, type AiDeps } from "./gemini";
import { logAi } from "./log";

const MAX_TEXT = 60000;
const CHUNK = 12000;
const BUDGET_MS = 10_000;
const ATTEMPT_TIMEOUT_MS = 8000;
const RETRY_DELAY_MS = 1200;
const TRANSIENT = new Set([429, 500, 502, 503, 504]);

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

type GeminiBody = { candidates?: { content?: { parts?: { text?: unknown; thought?: boolean }[] } }[] };

function answerText(body: GeminiBody): string | null {
  const parts = body.candidates?.[0]?.content?.parts ?? [];
  const text = parts
    .filter((p) => !p.thought && typeof p.text === "string")
    .map((p) => p.text as string)
    .join("");
  return text || null;
}

async function errorMessage(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: { status?: string; message?: string } };
    return [body.error?.status, body.error?.message].filter(Boolean).join(": ").slice(0, 300);
  } catch {
    return "";
  }
}

async function post(parts: unknown[], model: string, key: string, timeoutMs: number, doFetch: typeof fetch): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await doFetch(geminiUrl(model), {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: buildExtractionPrompt() }] },
        contents: [{ role: "user", parts }],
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

async function callGemini(parts: unknown[], label: string, redacted: boolean, truncated: boolean, deps: AiDeps): Promise<unknown> {
  const started = Date.now();
  const budget = deps.budgetMs ?? BUDGET_MS;
  const model = deps.model ?? (process.env.EXPO_PUBLIC_GEMINI_MODEL || DEFAULT_GEMINI_MODEL);
  const fallback = deps.fallbackModel ?? (process.env.EXPO_PUBLIC_GEMINI_FALLBACK_MODEL || DEFAULT_FALLBACK_MODEL);
  const models: string[] = [];
  let httpStatus: number | undefined;
  let rawAnswer: string | undefined;

  const fail = (err: AiError): never => {
    logAi({
      kind: "ai-call",
      model: models[models.length - 1] ?? model,
      modelsTried: models,
      sentence: label,
      redacted,
      truncated,
      durationMs: Date.now() - started,
      attempts: models.length,
      outcome: "error",
      httpStatus,
      rawAnswer,
      error: `${err.reason}: ${err.message}`,
    });
    throw err;
  };

  const key = deps.apiKey ?? process.env.EXPO_PUBLIC_GEMINI_API_KEY;
  if (!key) return fail(new AiError("no-key", "no EXPO_PUBLIC_GEMINI_API_KEY in .env"));

  const doFetch = deps.fetch ?? fetch;
  const remaining = () => budget - (Date.now() - started);
  const send = async (m: string): Promise<Response> => {
    const left = remaining();
    if (left < 500) return fail(new AiError("timeout", `over the ${budget} ms budget`));
    models.push(m);
    try {
      const res = await post(parts, m, key, Math.min(deps.timeoutMs ?? ATTEMPT_TIMEOUT_MS, left), doFetch);
      httpStatus = res.status;
      return res;
    } catch (e) {
      return fail(e instanceof AiError ? e : new AiError("network", String(e)));
    }
  };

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

  let json: unknown = null;
  try {
    rawAnswer = answerText((await res.json()) as GeminiBody) ?? undefined;
    json = rawAnswer ? JSON.parse(rawAnswer) : null;
  } catch {
    json = null;
  }
  if (json === null || typeof json !== "object") {
    return fail(new AiError("invalid", rawAnswer ? "answer is not valid JSON" : "empty answer"));
  }
  logAi({
    kind: "ai-call",
    model: models[models.length - 1] ?? model,
    modelsTried: models,
    sentence: label,
    redacted,
    truncated,
    durationMs: Date.now() - started,
    attempts: models.length,
    outcome: "ok",
    httpStatus,
    rawAnswer,
  });
  return json;
}

export async function extractFromText(
  text: string,
  meta: { sourceUrl: string; sourceName: string; venueHint?: string },
  deps: AiDeps = {},
): Promise<VenueExtraction> {
  if (text.replace(/\s/g, "").length < 200) {
    const err = new AiError("empty", "page text is empty or blocked");
    logAi({
      kind: "ai-call",
      model: deps.model ?? DEFAULT_GEMINI_MODEL,
      modelsTried: [],
      sentence: `extract text: ${meta.sourceName}`,
      redacted: false,
      truncated: false,
      durationMs: 0,
      attempts: 0,
      outcome: "error",
      error: `${err.reason}: ${err.message}`,
    });
    throw err;
  }
  const truncated = text.length > MAX_TEXT;
  const capped = truncated ? text.slice(0, MAX_TEXT) : text;
  const { text: safe, redacted } = redactPersonalData(capped, { keepAddresses: true });
  const chunks = splitChunks(safe);
  const results: VenueExtraction[] = [];
  for (const chunk of chunks) {
    const message = [
      `Source name: ${meta.sourceName}`,
      `Source URL: ${meta.sourceUrl}`,
      ...(meta.venueHint ? [`Venue hint: ${meta.venueHint}`] : []),
      "",
      chunk,
    ].join("\n");
    const json = await callGemini([{ text: message }], `extract text: ${meta.sourceName}`, redacted, truncated, deps);
    results.push(parseExtraction(json, chunk));
  }
  return mergeExtractions(results);
}

function splitChunks(text: string): string[] {
  if (text.length <= CHUNK) return [text];
  const chunks: string[] = [];
  let cur = "";
  const push = () => {
    if (cur) chunks.push(cur);
    cur = "";
  };
  for (let line of text.split("\n")) {
    while (line.length > CHUNK) {
      push();
      chunks.push(line.slice(0, CHUNK));
      line = line.slice(CHUNK);
    }
    if (cur && cur.length + 1 + line.length > CHUNK) push();
    cur = cur ? cur + "\n" + line : line;
  }
  push();
  return chunks;
}

const nameKey = (n: string) => n.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

function mergeExtractions(list: VenueExtraction[]): VenueExtraction {
  if (list.length === 1) return list[0];
  type V = VenueExtraction["venues"][number];
  const map = new Map<string, V>();
  for (const r of list) {
    for (const v of r.venues) {
      const key = nameKey(v.name) || v.name;
      const cur = map.get(key);
      if (!cur) {
        map.set(key, { ...v, sports: [...v.sports], facts: [...v.facts], events: [...v.events] });
        continue;
      }
      const seen = new Set(cur.facts.map((f) => `${f.field}|${f.quote}`));
      for (const f of v.facts) if (!seen.has(`${f.field}|${f.quote}`)) cur.facts.push(f);
      for (const s of v.sports) if (!cur.sports.includes(s)) cur.sports.push(s);
      const evSeen = new Set(cur.events.map((e) => `${e.title}|${e.startsAt}`));
      for (const e of v.events) if (!evSeen.has(`${e.title}|${e.startsAt}`)) cur.events.push(e);
      cur.address ??= v.address;
      if (cur.lat === undefined && v.lat !== undefined && v.lng !== undefined) {
        cur.lat = v.lat;
        cur.lng = v.lng;
      }
      cur.accessType ??= v.accessType;
      cur.indoor ??= v.indoor;
      cur.surfaceLabel ??= v.surfaceLabel;
      cur.openingHours ??= v.openingHours;
    }
  }
  return { venues: [...map.values()] };
}

export async function extractFromImage(base64: string, mimeType: string, deps: AiDeps = {}): Promise<VenueExtraction> {
  const parts = [
    { inline_data: { mime_type: mimeType, data: base64 } },
    {
      text: 'Extract the venue information from this photo. Answer with the JSON, plus an extra "transcription" field holding all the text you can read on the photo.',
    },
  ];
  const json = (await callGemini(parts, "extract image", false, false, deps)) as { transcription?: unknown };
  return parseExtraction(json, typeof json.transcription === "string" ? json.transcription : "");
}
