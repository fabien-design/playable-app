import { MAX_SENTENCE_LENGTH } from "@/domain/redact";

import { AiError, DEFAULT_GEMINI_MODEL, geminiUrl } from "../gemini";
import { TRANSCRIBE_PROMPT, transcribeAudio } from "../transcribe";

const reply = (text: string, extraParts: object[] = [], status = 200) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => ({ candidates: [{ content: { role: "model", parts: [...extraParts, { text }] } }] }),
  }) as unknown as Response;

const B64 = "QUJDREVGRw==";
const MIME = "audio/mp4";

describe("transcribeAudio", () => {
  it("posts once to the default model URL", async () => {
    const fetch = jest.fn().mockResolvedValue(reply("hello"));
    await transcribeAudio(B64, MIME, { fetch, key: "K" });
    expect(fetch).toHaveBeenCalledTimes(1);
    const expected = geminiUrl(process.env.EXPO_PUBLIC_GEMINI_MODEL || DEFAULT_GEMINI_MODEL);
    expect(fetch.mock.calls[0][0] === expected).toBe(true);
  });

  it("uses the model passed in deps", async () => {
    const fetch = jest.fn().mockResolvedValue(reply("hello"));
    await transcribeAudio(B64, MIME, { fetch, key: "K", model: "custom-model" });
    expect(fetch.mock.calls[0][0] === geminiUrl("custom-model")).toBe(true);
  });

  it("sends the key in the x-goog-api-key header, not the URL", async () => {
    const fetch = jest.fn().mockResolvedValue(reply("hello"));
    await transcribeAudio(B64, MIME, { fetch, key: "SECRET_KEY_123" });
    const [url, init] = fetch.mock.calls[0];
    expect(init.method === "POST").toBe(true);
    expect(init.headers["x-goog-api-key"] === "SECRET_KEY_123").toBe(true);
    expect(String(url).includes("SECRET_KEY_123")).toBe(false);
  });

  it("sends exactly one user message with exactly two parts", async () => {
    const fetch = jest.fn().mockResolvedValue(reply("hello"));
    await transcribeAudio(B64, MIME, { fetch, key: "K" });
    const body = JSON.parse(fetch.mock.calls[0][1].body);
    expect(body.contents.length === 1).toBe(true);
    expect(body.contents[0].role === "user").toBe(true);
    expect(body.contents[0].parts.length === 2).toBe(true);
  });

  it("sends the prompt as a text part and the audio as an inline_data part", async () => {
    const fetch = jest.fn().mockResolvedValue(reply("hello"));
    await transcribeAudio(B64, MIME, { fetch, key: "K" });
    const parts = JSON.parse(fetch.mock.calls[0][1].body).contents[0].parts;
    expect(parts.some((p: object) => JSON.stringify(p) === JSON.stringify({ text: TRANSCRIBE_PROMPT }))).toBe(true);
    expect(
      parts.some((p: object) => JSON.stringify(p) === JSON.stringify({ inline_data: { mime_type: MIME, data: B64 } })),
    ).toBe(true);
  });

  it("body contains the base64 and the prompt", async () => {
    const fetch = jest.fn().mockResolvedValue(reply("hello"));
    await transcribeAudio(B64, MIME, { fetch, key: "K" });
    const raw = fetch.mock.calls[0][1].body as string;
    expect(raw.includes(B64)).toBe(true);
    expect(raw.includes(JSON.stringify(TRANSCRIBE_PROMPT).slice(1, -1))).toBe(true);
  });

  it("body does not contain the key", async () => {
    const fetch = jest.fn().mockResolvedValue(reply("hello"));
    await transcribeAudio(B64, MIME, { fetch, key: "SECRET_KEY_123" });
    expect((fetch.mock.calls[0][1].body as string).includes("SECRET_KEY_123")).toBe(false);
  });

  it("returns the answer trimmed", async () => {
    const fetch = jest.fn().mockResolvedValue(reply("  lit tennis court  \n"));
    expect((await transcribeAudio(B64, MIME, { fetch, key: "K" })) === "lit tennis court").toBe(true);
  });

  it("removes surrounding double quotes", async () => {
    const fetch = jest.fn().mockResolvedValue(reply('"lit tennis court"'));
    expect((await transcribeAudio(B64, MIME, { fetch, key: "K" })) === "lit tennis court").toBe(true);
  });

  it("removes surrounding single quotes", async () => {
    const fetch = jest.fn().mockResolvedValue(reply("'lit tennis court'"));
    expect((await transcribeAudio(B64, MIME, { fetch, key: "K" })) === "lit tennis court").toBe(true);
  });

  it("cuts the answer to MAX_SENTENCE_LENGTH", async () => {
    const fetch = jest.fn().mockResolvedValue(reply("a".repeat(MAX_SENTENCE_LENGTH + 100)));
    const out = await transcribeAudio(B64, MIME, { fetch, key: "K" });
    expect(out !== null && out.length <= MAX_SENTENCE_LENGTH).toBe(true);
    expect(out !== null && out.length > 0).toBe(true);
  });

  it("returns null for an empty answer", async () => {
    const fetch = jest.fn().mockResolvedValue(reply(""));
    expect((await transcribeAudio(B64, MIME, { fetch, key: "K" })) === null).toBe(true);
  });

  it("returns null for a whitespace answer", async () => {
    const fetch = jest.fn().mockResolvedValue(reply("   \n\t "));
    expect((await transcribeAudio(B64, MIME, { fetch, key: "K" })) === null).toBe(true);
  });

  it("skips parts marked thought: true", async () => {
    const fetch = jest.fn().mockResolvedValue(reply("ramp access", [{ text: "THINKING about it", thought: true }]));
    expect((await transcribeAudio(B64, MIME, { fetch, key: "K" })) === "ramp access").toBe(true);
  });

  it("throws an AiError on a non-OK HTTP status", async () => {
    const fetch = jest.fn().mockResolvedValue(reply("x", [], 500));
    await expect(transcribeAudio(B64, MIME, { fetch, key: "K" })).rejects.toBeInstanceOf(AiError);
  });

  it("throws an AiError on a 400 status", async () => {
    const fetch = jest.fn().mockResolvedValue(reply("x", [], 400));
    await expect(transcribeAudio(B64, MIME, { fetch, key: "K" })).rejects.toBeInstanceOf(AiError);
  });

  it("throws an AiError when fetch rejects", async () => {
    const fetch = jest.fn().mockRejectedValue(new Error("offline"));
    await expect(transcribeAudio(B64, MIME, { fetch, key: "K" })).rejects.toBeInstanceOf(AiError);
  });

  it("throws an AiError without calling fetch when there is no key", async () => {
    const saved = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
    delete process.env.EXPO_PUBLIC_GEMINI_API_KEY;
    const fetch = jest.fn();
    try {
      await expect(transcribeAudio(B64, MIME, { fetch })).rejects.toBeInstanceOf(AiError);
      expect(fetch).not.toHaveBeenCalled();
    } finally {
      if (saved !== undefined) process.env.EXPO_PUBLIC_GEMINI_API_KEY = saved;
    }
  });
});
