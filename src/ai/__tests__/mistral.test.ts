import { clearMistralCache, mistralParse, MistralError, MISTRAL_URL } from "../mistral";
import { parseFilters } from "../searchFilters";

const reply = (content: unknown, status = 200) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => ({ choices: [{ message: { content: typeof content === "string" ? content : JSON.stringify(content) } }] }),
  }) as unknown as Response;

beforeEach(() => clearMistralCache());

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

describe("mistralParse", () => {
  it("sends only the sentence and returns validated filters", async () => {
    const fetch = jest.fn().mockResolvedValue(reply({ sports: ["tennis"], lit: true, openAfter: "19:00" }));
    const f = await mistralParse("Lit tennis court after 7 pm", { fetch, apiKey: "k" });
    expect(f).toEqual({ sports: ["tennis"], accessibility: [], lit: true, openAfter: "19:00" });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe(MISTRAL_URL);
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ model: "mistral-small-latest", temperature: 0, response_format: { type: "json_object" } });
    expect(body.messages[1]).toEqual({ role: "user", content: "Lit tennis court after 7 pm" });
    expect(body.messages).toHaveLength(2);
  });

  it("caches by lowercased sentence", async () => {
    const fetch = jest.fn().mockResolvedValue(reply({ sports: ["soccer"] }));
    await mistralParse("Soccer", { fetch, apiKey: "k" });
    await mistralParse("  soccer ", { fetch, apiKey: "k" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("retries once after a 429", async () => {
    const fetch = jest.fn().mockResolvedValueOnce(reply({}, 429)).mockResolvedValueOnce(reply({ sports: ["boccia"] }));
    await expect(mistralParse("boccia", { fetch, apiKey: "k", retryDelayMs: 1 })).resolves.toMatchObject({ sports: ["boccia"] });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("fails without a key, on timeout, on HTTP errors and on invalid JSON", async () => {
    await expect(mistralParse("x", { fetch: jest.fn(), apiKey: "" })).rejects.toMatchObject({ reason: "no-key" });

    const hang = jest.fn((_url: string, init: RequestInit) => new Promise<Response>((_, reject) => init.signal?.addEventListener("abort", () => reject(new Error("aborted")))));
    await expect(mistralParse("slow", { fetch: hang as never, apiKey: "k", timeoutMs: 10 })).rejects.toMatchObject({ reason: "timeout" });

    await expect(mistralParse("err", { fetch: jest.fn().mockResolvedValue(reply({}, 500)), apiKey: "k" })).rejects.toBeInstanceOf(MistralError);
    await expect(mistralParse("bad", { fetch: jest.fn().mockResolvedValue(reply("not json")), apiKey: "k" })).rejects.toMatchObject({ reason: "invalid" });
  });
});
