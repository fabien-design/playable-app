import { clearAiCache } from "@/ai/gemini";

import { parseSearch } from "../search";

beforeEach(() => clearAiCache());

describe("parseSearch", () => {
  it('falls back to the offline parser when there is no key or no network', async () => {
    const offline = await parseSearch("wheelchair basketball for beginners", { apiKey: "" });
    expect(offline.parser).toBe("offline");
    expect(offline.filters.sports).toEqual(["wheelchair_basketball"]);

    const down = await parseSearch("tennis", { apiKey: "k", fetch: jest.fn().mockRejectedValue(new Error("offline")) });
    expect(down).toEqual({ parser: "offline", filters: { sports: ["tennis"], accessibility: [] } });
  });

  it("uses the AI when it answers", async () => {
    const fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify({ sports: ["tennis"], lit: true }) }] } }] }),
    });
    const r = await parseSearch("tennis with lights", { apiKey: "k", fetch });
    expect(r).toEqual({ parser: "ai", filters: { sports: ["tennis"], accessibility: [], lit: true } });
  });
});
