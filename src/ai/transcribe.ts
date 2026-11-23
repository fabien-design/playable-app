// Speech-to-text through Gemini (ADR-0022): the recording is sent only to transcribe it.
// Nothing else is sent, and the audio is never logged.
import { MAX_SENTENCE_LENGTH } from "@/domain/redact";

import { AiError, DEFAULT_GEMINI_MODEL, geminiUrl } from "./gemini";

export const TRANSCRIBE_PROMPT =
  "Transcribe this spoken search for sports venues in English. Return only the sentence, no quotes, no comments.";

const DEFAULT_TIMEOUT_MS = 20_000;

export type TranscribeDeps = { fetch?: typeof fetch; key?: string; model?: string; timeoutMs?: number };

type GeminiBody = { candidates?: { content?: { parts?: { text?: unknown; thought?: boolean }[] } }[] };

export async function transcribeAudio(base64: string, mimeType: string, deps: TranscribeDeps = {}): Promise<string | null> {
  // Read exactly `process.env.EXPO_PUBLIC_…` so Expo can inline it at build time.
  const key = deps.key ?? process.env.EXPO_PUBLIC_GEMINI_API_KEY;
  if (!key) throw new AiError("no-key", "no EXPO_PUBLIC_GEMINI_API_KEY in .env");
  const model = deps.model ?? (process.env.EXPO_PUBLIC_GEMINI_MODEL || DEFAULT_GEMINI_MODEL);
  const doFetch = deps.fetch ?? fetch;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), deps.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  let res: Response;
  try {
    res = await doFetch(geminiUrl(model), {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [
          { role: "user", parts: [{ text: TRANSCRIBE_PROMPT }, { inline_data: { mime_type: mimeType, data: base64 } }] },
        ],
        generationConfig: { temperature: 0 },
      }),
      signal: controller.signal,
    });
  } catch (e) {
    if (controller.signal.aborted) throw new AiError("timeout");
    throw new AiError("network", e instanceof Error ? e.message : String(e));
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) {
    const reason = res.status === 429 ? "rate-limited" : res.status >= 500 ? "overloaded" : "http";
    throw new AiError(reason, `HTTP ${res.status}`);
  }

  let body: GeminiBody;
  try {
    body = (await res.json()) as GeminiBody;
  } catch {
    throw new AiError("invalid", "unreadable response");
  }
  const parts = body.candidates?.[0]?.content?.parts ?? [];
  let text = parts
    .filter((p) => !p.thought && typeof p.text === "string")
    .map((p) => p.text as string)
    .join("")
    .trim();
  text = text.replace(/^["']+|["']+$/g, "").trim().slice(0, MAX_SENTENCE_LENGTH).trimEnd();
  return text || null;
}
