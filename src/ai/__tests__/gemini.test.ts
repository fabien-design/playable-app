import { aiParse, AiError, clearAiCache, DEFAULT_GEMINI_MODEL, geminiUrl } from "../gemini";
import { getAiLog, type AiCallEntry } from "../log";
import { parseFilters } from "../searchFilters";

const reply = (content: unknown, status = 200, extraParts: object[] = []) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => ({
      candidates: [
        { content: { role: "model", parts: [...extraParts, { text: typeof content === "string" ? content : JSON.stringify(content) }] } },
      ],
    }),
  }) as unknown as Response;

beforeEach(() => clearAiCache());

describe("parseFilters", () => {
  it("keeps known values and drops unknown or malformed ones", () => {
    expect(
      parseFilters({
        sports: ["basketball", "curling", 3, "basketball"],
        accessibility: ["path", "wifi"],
        lit: "yes",
        openAfter: "8 pm",
        day: "someday",
        near: "work",
        maxDistanceMi: -2,
        extra: "ignored",
      }),
    ).toEqual({ sports: ["basketball"], accessibility: ["path"], near: "work" });
    expect(parseFilters({})).toEqual({ sports: [], accessibility: [] });
    expect(parseFilters("nope")).toBeNull();
    expect(parseFilters([1])).toBeNull();
  });
});

describe("aiParse (Gemini)", () => {
  it("sends only the sentence, with the key in a header, and returns validated filters", async () => {
    const fetch = jest.fn().mockResolvedValue(reply({ sports: ["tennis"], lit: true, openAfter: "19:00" }));
    const f = await aiParse("Lit tennis court after 7 pm", { fetch, apiKey: "SECRET_KEY_123" });
    expect(f).toEqual({ sports: ["tennis"], accessibility: [], lit: true, openAfter: "19:00" });

    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe(geminiUrl(DEFAULT_GEMINI_MODEL));
    expect(url).not.toContain("SECRET_KEY_123"); // key never in the URL
    expect(init.headers["x-goog-api-key"]).toBe("SECRET_KEY_123");
    const body = JSON.parse(init.body);
    expect(body.generationConfig).toEqual({ temperature: 0, responseMimeType: "application/json" });
    expect(body.contents).toEqual([{ role: "user", parts: [{ text: "Lit tennis court after 7 pm" }] }]);
    expect(Object.keys(body).sort()).toEqual(["contents", "generationConfig", "system_instruction"]);
  });

  it("ignores thought parts in the answer", async () => {
    const fetch = jest.fn().mockResolvedValue(reply({ sports: ["boccia"] }, 200, [{ text: "thinking…", thought: true }]));
    await expect(aiParse("boccia", { fetch, apiKey: "k" })).resolves.toMatchObject({ sports: ["boccia"] });
  });

  it("caches by lowercased sentence", async () => {
    const fetch = jest.fn().mockResolvedValue(reply({ sports: ["soccer"] }));
    await aiParse("Soccer", { fetch, apiKey: "k" });
    await aiParse("  soccer ", { fetch, apiKey: "k" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("retries once after a 429", async () => {
    const fetch = jest.fn().mockResolvedValueOnce(reply({}, 429)).mockResolvedValueOnce(reply({ sports: ["boccia"] }));
    await expect(aiParse("boccia", { fetch, apiKey: "k", retryDelayMs: 1 })).resolves.toMatchObject({ sports: ["boccia"] });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("fails without a key, on timeout, on HTTP errors and on invalid JSON", async () => {
    await expect(aiParse("x", { fetch: jest.fn(), apiKey: "" })).rejects.toMatchObject({ reason: "no-key" });

    const hang = jest.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_, reject) => init.signal?.addEventListener("abort", () => reject(new Error("aborted")))),
    );
    await expect(aiParse("slow", { fetch: hang as never, apiKey: "k", timeoutMs: 10 })).rejects.toMatchObject({ reason: "timeout" });

    await expect(aiParse("err", { fetch: jest.fn().mockResolvedValue(reply({}, 400)), apiKey: "k" })).rejects.toBeInstanceOf(AiError);
    await expect(aiParse("bad", { fetch: jest.fn().mockResolvedValue(reply("not json")), apiKey: "k" })).rejects.toMatchObject({
      reason: "invalid",
    });
  });
});

describe("aiParse guardrails", () => {
  const sentTexts = (fetch: jest.Mock) => fetch.mock.calls.map(([, init]) => JSON.parse(init.body).contents[0].parts[0].text);

  it("retries once when overloaded, then switches to the fallback model", async () => {
    const fetch = jest
      .fn()
      .mockResolvedValueOnce(reply({}, 503))
      .mockResolvedValueOnce(reply({}, 503))
      .mockResolvedValueOnce(reply({ sports: ["tennis"] }));
    const f = await aiParse("tennis", { fetch, apiKey: "k", model: "main-model", fallbackModel: "backup-model", retryDelayMs: 1 });
    expect(f.sports).toEqual(["tennis"]);
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([geminiUrl("main-model"), geminiUrl("main-model"), geminiUrl("backup-model")]);
    expect((getAiLog()[0] as AiCallEntry).modelsTried).toEqual(["main-model", "main-model", "backup-model"]);
  });

  it("gives up as overloaded when every model stays at 503", async () => {
    const fetch = jest.fn().mockResolvedValue(reply({}, 503));
    await expect(aiParse("x", { fetch, apiKey: "k", model: "a", fallbackModel: "b", retryDelayMs: 1 })).rejects.toMatchObject({ reason: "overloaded" });
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("does not retry a non-transient error", async () => {
    const fetch = jest.fn().mockResolvedValue(reply({}, 400));
    await expect(aiParse("x", { fetch, apiKey: "k", retryDelayMs: 1 })).rejects.toMatchObject({ reason: "http" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("stays within the time budget", async () => {
    const hang = jest.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_, reject) => init.signal?.addEventListener("abort", () => reject(new Error("aborted")))),
    );
    const t0 = Date.now();
    await expect(aiParse("slow", { fetch: hang as never, apiKey: "k", budgetMs: 800, timeoutMs: 5000 })).rejects.toMatchObject({ reason: "timeout" });
    expect(Date.now() - t0).toBeLessThan(2000);
  });

  it("sends the sentence capped and without personal data, and logs that it did", async () => {
    const fetch = jest.fn().mockResolvedValue(reply({ sports: ["tennis"] }));
    await aiParse(`tennis near 12 Elm St, call 617-555-0142 ${"please ".repeat(60)}`, { fetch, apiKey: "k" });
    const [sent] = sentTexts(fetch);
    expect(sent).toContain("[address]");
    expect(sent).toContain("[phone]");
    expect(sent).not.toContain("617-555-0142");
    expect(sent.length).toBeLessThanOrEqual(200);
    expect(getAiLog()[0]).toMatchObject({ redacted: true, truncated: true });
  });
});
