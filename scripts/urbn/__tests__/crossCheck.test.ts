/** @jest-environment node */
import { crossCheck } from "../crossCheck";

const ai = (field: string, value: string) => ({
  field,
  value,
  quote: "q",
  sourceUrl: "https://urbnparks.com/p",
  sourceName: "urbnparks.com (AI)",
  method: "ai",
});
const parser = (field: string, value: string) => ({
  field,
  value,
  quote: "q",
  sourceUrl: "https://urbnparks.com/p",
  sourceName: "urbnparks.com",
  method: "parser",
});
const run = (a: any[], p: any[]) => (crossCheck as any)(a, p);
const count = (r: any, f: string, m: string) =>
  r.facts.filter((x: any) => x.field === f && x.method === m).length;

describe("crossCheck", () => {
  it("agree keeps both sources", () => {
    const r = run([ai("lighting", "yes")], [parser("lighting", "yes")]);
    expect(r.facts.length === 2).toBe(true);
    expect(count(r, "lighting", "ai") === 1).toBe(true);
    expect(count(r, "lighting", "parser") === 1).toBe(true);
    expect(r.summary.fields.lighting === "agree").toBe(true);
    expect(r.summary.agree === 1).toBe(true);
  });
  it("disagree keeps both sources", () => {
    const r = run([ai("lighting", "yes")], [parser("lighting", "no")]);
    expect(r.facts.length === 2).toBe(true);
    expect(r.summary.fields.lighting === "disagree").toBe(true);
    expect(r.summary.disagree === 1).toBe(true);
  });
  it("AI lighting yes without parser is aiOnly", () => {
    const r = run([ai("lighting", "yes")], []);
    expect(r.facts.length === 1).toBe(true);
    expect(r.summary.fields.lighting === "aiOnly").toBe(true);
    expect(r.summary.aiOnly === 1).toBe(true);
  });
  it("AI yes on other field without parser is dropped and not counted", () => {
    const r = run([ai("restrooms", "yes")], []);
    expect(r.facts.length === 0).toBe(true);
    expect(r.summary.aiOnly === 0).toBe(true);
    expect(r.summary.fields.restrooms === undefined).toBe(true);
  });
  it("AI no on other field is kept as aiOnly", () => {
    const r = run([ai("restrooms", "no")], []);
    expect(r.facts.length === 1).toBe(true);
    expect(r.summary.fields.restrooms === "aiOnly").toBe(true);
    expect(r.summary.aiOnly === 1).toBe(true);
  });
  it("AI yes on other field confirmed by parser is kept", () => {
    const r = run([ai("restrooms", "yes")], [parser("restrooms", "yes")]);
    expect(r.facts.length === 2).toBe(true);
    expect(r.summary.fields.restrooms === "agree").toBe(true);
    expect(r.summary.agree === 1).toBe(true);
  });
  it("parser-only facts are kept", () => {
    const r = run([], [parser("parking", "yes")]);
    expect(r.facts.length === 1).toBe(true);
    expect(r.facts[0].method === "parser").toBe(true);
    expect(r.summary.fields.parking === "parserOnly").toBe(true);
    expect(r.summary.parserOnly === 1).toBe(true);
  });
  it("empty inputs give empty result", () => {
    const r = run([], []);
    expect(r.facts.length === 0).toBe(true);
    expect(
      r.summary.agree === 0 &&
        r.summary.disagree === 0 &&
        r.summary.aiOnly === 0 &&
        r.summary.parserOnly === 0,
    ).toBe(true);
  });
  it("does not mutate inputs", () => {
    const a = [ai("lighting", "yes"), ai("restrooms", "yes")];
    const p = [parser("lighting", "no")];
    const sa = JSON.stringify(a);
    const sp = JSON.stringify(p);
    run(a, p);
    expect(JSON.stringify(a) === sa).toBe(true);
    expect(JSON.stringify(p) === sp).toBe(true);
  });
});
