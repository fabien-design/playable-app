// In-memory log of AI calls and searches, for debugging the demo. Never contains the API key.
// Dev builds also print each entry to the Metro terminal (`npx expo start`).
import type { SearchFilters } from "@/domain/search";

export type AiCallEntry = {
  kind: "ai-call";
  id: number;
  at: string; // ISO
  model: string;
  sentence: string;
  /** "backup": Gemini failed and the demo backup answer was used (src/ai/backup.ts). */
  outcome: "ok" | "cache" | "error" | "backup";
  durationMs: number;
  attempts: number;
  /** Every model called, in order (retry and fallback included). */
  modelsTried?: string[];
  /** Personal data was removed from the sentence before sending. */
  redacted?: boolean;
  /** The sentence was cut to the maximum length before sending. */
  truncated?: boolean;
  httpStatus?: number;
  /** The model's raw answer text (truncated). */
  rawAnswer?: string;
  filters?: SearchFilters;
  error?: string;
};

export type SearchEntry = {
  kind: "search";
  id: number;
  at: string;
  sentence: string;
  parser: "ai" | "offline";
  /** Why the offline parser was used. */
  fallbackReason?: string;
  filters: SearchFilters;
  durationMs: number;
};

export type LogEntry = AiCallEntry | SearchEntry;
type NewEntry = Omit<AiCallEntry, "id" | "at"> | Omit<SearchEntry, "id" | "at">;

export const MAX_ENTRIES = 50;
const MAX_RAW = 2000;

let entries: LogEntry[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

const printToConsole = typeof __DEV__ !== "undefined" && __DEV__ && process.env.NODE_ENV !== "test";

function format(e: LogEntry): string {
  if (e.kind === "ai-call") {
    const tried = e.modelsTried && e.modelsTried.length > 1 ? ` · tried ${e.modelsTried.join(" → ")}` : "";
    const flags = [e.redacted ? "personal data removed" : null, e.truncated ? "cut to max length" : null].filter(Boolean).join(", ");
    const head = `[AI] ${e.model} · ${e.outcome}${e.httpStatus ? ` · HTTP ${e.httpStatus}` : ""} · ${e.durationMs} ms · ${e.attempts} attempt(s)${tried}${flags ? ` · ${flags}` : ""}`;
    const body =
      e.outcome === "error" ? `error: ${e.error}` : e.outcome === "backup" ? `backup data used (${e.error})` : `filters: ${JSON.stringify(e.filters)}`;
    const raw = e.rawAnswer ? `\n     raw: ${e.rawAnswer}` : "";
    return `${head}\n     sentence: "${e.sentence}"\n     ${body}${raw}`;
  }
  const why = e.fallbackReason ? ` (fallback: ${e.fallbackReason})` : "";
  return `[Search] ${e.parser}${why} · ${e.durationMs} ms\n     sentence: "${e.sentence}"\n     filters: ${JSON.stringify(e.filters)}`;
}

export function logAi(entry: NewEntry): LogEntry {
  const full = {
    ...entry,
    ...("rawAnswer" in entry && entry.rawAnswer ? { rawAnswer: entry.rawAnswer.slice(0, MAX_RAW) } : {}),
    id: nextId++,
    at: new Date().toISOString(),
  } as LogEntry;
  entries = [full, ...entries].slice(0, MAX_ENTRIES);
  if (printToConsole) console.log(format(full));
  listeners.forEach((l) => l());
  return full;
}

/** Newest first. The array identity changes on every write (for useSyncExternalStore). */
export function getAiLog(): readonly LogEntry[] {
  return entries;
}

export function clearAiLog() {
  entries = [];
  listeners.forEach((l) => l());
}

export function subscribeAiLog(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export { format as formatLogEntry };
