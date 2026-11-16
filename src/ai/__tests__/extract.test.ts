import { buildExtractionPrompt } from "../extraction";
import { AiError, clearAiCache, geminiUrl } from "../gemini";
import { clearAiLog, getAiLog } from "../log";
import { extractFromImage, extractFromText } from "../extract";

const reply = (content: unknown, status = 200) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => ({
      candidates: [{ content: { role: "model", parts: [{ text: typeof content === "string" ? content : JSON.stringify(content) }] } }],
    }),
  }) as unknown as Response;

const venue = (quote: string) => ({
  venues: [{ name: "Fictional Court", sports: [], facts: [{ field: "hours", value: "yes", confidence: 0.9, quote }], events: [] }],
});
const META = { sourceUrl: "https://example.org/p", sourceName: "Example" };
const SRC =
  "Fictional Court is open daily from 8 AM to 8 PM. The court has two full-size basketball hoops, a smooth asphalt surface and benches along the east fence. Visitors can reach it by bus from the main street, and a small parking lot sits behind the community building.";

beforeEach(() => {
  clearAiCache();
  clearAiLog();
});

describe("extractFromText", () => {
  it("posts to the Gemini url with key header, system prompt and JSON mime type", async () => {
    const fetch = jest.fn().mockResolvedValue(reply(venue("open daily")));
    await extractFromText(SRC, META, { fetch, apiKey: "K", model: "m1" });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe(geminiUrl("m1"));
    expect(init.headers["x-goog-api-key"]).toBe("K");
    const body = JSON.parse(init.body);
    expect(body.system_instruction.parts[0].text).toBe(buildExtractionPrompt());
    expect(body.generationConfig.responseMimeType).toBe("application/json");
  });

  it("includes the source text and the venue hint in the request", async () => {
    const fetch = jest.fn().mockResolvedValue(reply(venue("open daily")));
    await extractFromText(SRC, { ...META, venueHint: "HINT_VENUE_XYZ" }, { fetch, apiKey: "K" });
    const body = fetch.mock.calls[0][1].body as string;
    expect(body.includes("open daily from 8 AM")).toBe(true);
    expect(body.includes("HINT_VENUE_XYZ")).toBe(true);
  });

  it("redacts emails from the request body", async () => {
    const fetch = jest.fn().mockResolvedValue(reply(venue("open daily")));
    await extractFromText(`${SRC} Contact john.doe@mail.com`, META, { fetch, apiKey: "K" });
    expect((fetch.mock.calls[0][1].body as string).includes("john.doe@mail.com")).toBe(false);
  });

  it("caps the text at 30000 characters", async () => {
    const fetch = jest.fn().mockResolvedValue(reply({ venues: [] }));
    await extractFromText("a".repeat(30000) + "ZZTAILMARKER", META, { fetch, apiKey: "K" });
    expect((fetch.mock.calls[0][1].body as string).includes("ZZTAILMARKER")).toBe(false);
  });

  it("keeps a fact whose quote is in the source text", async () => {
    const fetch = jest.fn().mockResolvedValue(reply(venue("open daily from 8 AM")));
    const r = await extractFromText(SRC, META, { fetch, apiKey: "K" });
    expect(r.venues[0].facts.length).toBe(1);
  });

  it("drops a fact whose quote is not in the source text", async () => {
    const fetch = jest.fn().mockResolvedValue(reply(venue("invented sentence nowhere")));
    const r = await extractFromText(SRC, META, { fetch, apiKey: "K" });
    expect(r.venues[0].facts.length).toBe(0);
  });

  it("logs an ai-call entry", async () => {
    const fetch = jest.fn().mockResolvedValue(reply(venue("open daily")));
    await extractFromText(SRC, META, { fetch, apiKey: "K" });
    expect(getAiLog().some((e) => e.kind === "ai-call")).toBe(true);
  });

  it("throws no-key when the api key is empty", async () => {
    const fetch = jest.fn();
    const err = await extractFromText(SRC, META, { fetch, apiKey: "" }).catch((e) => e);
    expect(err instanceof AiError && err.reason === "no-key").toBe(true);
  });

  it("throws an http AiError on a 400 reply", async () => {
    const fetch = jest.fn().mockResolvedValue(reply("bad", 400));
    const err = await extractFromText(SRC, META, { fetch, apiKey: "K", retryDelayMs: 1 }).catch((e) => e);
    expect(err instanceof AiError && err.reason === "http").toBe(true);
  });

  it("retries after a 503 and succeeds", async () => {
    const fetch = jest.fn().mockResolvedValueOnce(reply("x", 503)).mockResolvedValueOnce(reply(venue("open daily")));
    const r = await extractFromText(SRC, META, { fetch, apiKey: "K", retryDelayMs: 1 });
    expect(r.venues.length).toBe(1);
  });
});

describe("extractFromImage", () => {
  const img = (quote: string) => ({ ...venue(quote), transcription: "Fictional Court posted hours 8 AM to 8 PM" });

  it("sends the image as snake_case inline_data with the system instruction", async () => {
    const fetch = jest.fn().mockResolvedValue(reply(img("posted hours")));
    await extractFromImage("QUJD", "image/jpeg", { fetch, apiKey: "K" });
    const body = JSON.parse(fetch.mock.calls[0][1].body);
    const parts = body.contents.flatMap((c: any) => c.parts);
    expect(parts.some((p: any) => p.inline_data?.mime_type === "image/jpeg" && p.inline_data?.data === "QUJD")).toBe(true);
    expect(body.system_instruction.parts[0].text).toBe(buildExtractionPrompt());
  });

  it("keeps a fact whose quote is in the transcription", async () => {
    const fetch = jest.fn().mockResolvedValue(reply(img("posted hours 8 AM")));
    const r = await extractFromImage("QUJD", "image/png", { fetch, apiKey: "K" });
    expect(r.venues[0].facts.length).toBe(1);
  });

  it("drops a fact whose quote is not in the transcription", async () => {
    const fetch = jest.fn().mockResolvedValue(reply(img("never written on the photo")));
    const r = await extractFromImage("QUJD", "image/png", { fetch, apiKey: "K" });
    expect(r.venues[0].facts.length).toBe(0);
  });
});

describe("extractFromText public addresses", () => {
  it("keeps a public address but removes emails", async () => {
    const fetch = jest.fn().mockResolvedValue(reply(venue("open daily")));
    await extractFromText(`${SRC} Cutillo Park is at 16 Stillman St, Boston. Contact john.doe@mail.com`, META, { fetch, apiKey: "K" });
    const body = fetch.mock.calls[0][1].body as string;
    expect(body.includes("16 Stillman St")).toBe(true);
    expect(body.includes("john.doe@mail.com")).toBe(false);
  });
});
