import { aiParse, AiError, clearAiCache, DEFAULT_GEMINI_MODEL, geminiUrl } from "../gemini";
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

    await expect(aiParse("err", { fetch: jest.fn().mockResolvedValue(reply({}, 500)), apiKey: "k" })).rejects.toBeInstanceOf(AiError);
    await expect(aiParse("bad", { fetch: jest.fn().mockResolvedValue(reply("not json")), apiKey: "k" })).rejects.toMatchObject({
      reason: "invalid",
    });
  });
});
