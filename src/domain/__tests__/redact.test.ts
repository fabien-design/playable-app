import { MAX_SENTENCE_LENGTH, prepareForAi, redactPersonalData } from "../redact";

describe("redactPersonalData", () => {
  it("removes emails, phone numbers, street addresses and self-introductions", () => {
    expect(redactPersonalData("tennis near 12 Elm St, email me at john.doe@mail.com")).toEqual({
      text: "tennis near [address], email me at [email]",
      redacted: true,
    });
    expect(redactPersonalData("call 617-555-0142 or (617) 555 0142 or +1 617.555.0142").text).toBe(
      "call [phone] or [phone] or [phone]",
    );
    expect(redactPersonalData("basketball close to 1200 Commonwealth Avenue").text).toBe("basketball close to [address]");
    expect(redactPersonalData("my name is Maya Lopez and I want a quiet court").text).toBe("my name is [name] and I want a quiet court");
    expect(redactPersonalData("I'm John, lit court tonight").text).toBe("I'm [name], lit court tonight");
  });

  it("keeps everything a search needs", () => {
    for (const s of [
      "lit court open after 8 pm, wheelchair accessible, near work",
      "pickup basketball in Cambridge after 18h",
      "pickleball tomorrow after 7:30pm within 2 miles",
      "7v7 soccer near Union Square",
      "a 5k run on saturday",
      "find 2 basketball courts",
      "1 tennis court near me",
      "I'm looking for a free indoor gym",
    ]) {
      expect(redactPersonalData(s)).toEqual({ text: s, redacted: false });
    }
  });
});

describe("prepareForAi", () => {
  it("trims, collapses spaces and caps the length", () => {
    expect(prepareForAi("  lit   court  ").text).toBe("lit court");
    const long = "tennis ".repeat(100);
    const p = prepareForAi(long);
    expect(p.text.length).toBeLessThanOrEqual(MAX_SENTENCE_LENGTH);
    expect(p.truncated).toBe(true);
    expect(prepareForAi("tennis").truncated).toBe(false);
  });
});

describe("redactPersonalData keepAddresses", () => {
  it("keeps a public street address but still removes personal data", () => {
    expect(redactPersonalData("Cutillo Park, 16 Stillman St, Boston, MA", { keepAddresses: true }).text.includes("16 Stillman St")).toBe(true);
    const t = redactPersonalData("mail a@b.com call 617-555-0142 my name is Maya", { keepAddresses: true }).text;
    expect(t.includes("[email]") && t.includes("[phone]") && t.includes("my name is [name]")).toBe(true);
  });
  it("still redacts addresses by default", () => {
    expect(redactPersonalData("Cutillo Park, 16 Stillman St, Boston").text.includes("[address]")).toBe(true);
  });
});
