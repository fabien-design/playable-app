import { clearAiCache, aiParse } from "../gemini";
import { clearAiLog, formatLogEntry, getAiLog, MAX_ENTRIES, subscribeAiLog, type AiCallEntry } from "../log";
import { parseSearch } from "@/data/search";

const KEY = "SECRET_KEY_123";
const ok = (content: unknown) =>
  ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(content) }] } }] }) }) as unknown as Response;
const failing = (status: number, message: string) =>
  ({ ok: false, status, json: async () => ({ error: { status: "NOT_FOUND", message } }) }) as unknown as Response;

beforeEach(() => {
  clearAiCache();
  clearAiLog();
});

const last = () => getAiLog()[0];

describe("AI log", () => {
  it("logs a successful call with model, status, attempts, raw answer and filters", async () => {
    await aiParse("tennis", { apiKey: KEY, fetch: jest.fn().mockResolvedValue(ok({ sports: ["tennis"] })) });
    const e = last() as AiCallEntry;
    expect(e).toMatchObject({ kind: "ai-call", outcome: "ok", httpStatus: 200, attempts: 1, sentence: "tennis" });
    expect(e.rawAnswer).toBe('{"sports":["tennis"]}');
    expect(e.filters).toEqual({ sports: ["tennis"], accessibility: [] });
  });

  it("logs cache hits, retries and errors with Gemini's message", async () => {
    const fetch = jest
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 429, json: async () => ({}) })
      .mockResolvedValueOnce(ok({ sports: ["soccer"] }));
    await aiParse("soccer", { apiKey: KEY, fetch, retryDelayMs: 1 });
    expect(last()).toMatchObject({ outcome: "ok", attempts: 2 });
    await aiParse("Soccer", { apiKey: KEY, fetch });
    expect(last()).toMatchObject({ outcome: "cache" });

    await expect(aiParse("x", { apiKey: KEY, fetch: jest.fn().mockResolvedValue(failing(404, "models/nope is not found")) })).rejects.toThrow();
    expect(last()).toMatchObject({ outcome: "error", httpStatus: 404 });
    expect((last() as AiCallEntry).error).toContain("models/nope is not found");
  });

  it("logs which parser a search used and why it fell back", async () => {
    await parseSearch("boccia", { apiKey: "" });
    expect(getAiLog().map((e) => e.kind)).toEqual(["search", "ai-call"]);
    expect(last()).toMatchObject({ kind: "search", parser: "offline", fallbackReason: "no-key" });
  });

  it("never contains the API key", async () => {
    await aiParse("a", { apiKey: KEY, fetch: jest.fn().mockResolvedValue(ok({ sports: [] })) });
    await aiParse("b", { apiKey: KEY, fetch: jest.fn().mockResolvedValue(failing(400, "bad")) }).catch(() => {});
    const dump = JSON.stringify(getAiLog()) + getAiLog().map(formatLogEntry).join("\n");
    expect(dump).not.toContain(KEY);
  });

  it("keeps the last 50 entries, newest first, and notifies subscribers", async () => {
    const listener = jest.fn();
    const unsubscribe = subscribeAiLog(listener);
    for (let i = 0; i < MAX_ENTRIES + 5; i++) await parseSearch(`s${i}`, { apiKey: "" });
    expect(getAiLog()).toHaveLength(MAX_ENTRIES);
    expect(last()).toMatchObject({ sentence: `s${MAX_ENTRIES + 4}` });
    expect(listener).toHaveBeenCalled();
    unsubscribe();
  });
});
