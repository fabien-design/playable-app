import { composeResults, pickSponsoredCard } from "../sponsored";

type V = { id: string };
type Ad = { title: string };

const v = (id: string): V => ({ id });
const ranked = (n: number): V[] => Array.from({ length: n }, (_, i) => v(`v${i + 1}`));
const ad: Ad = { title: "Sponsored" };

const results = (out: ReturnType<typeof composeResults<V, Ad>>) =>
  out.filter((x) => x.kind === "result") as Extract<(typeof out)[number], { kind: "result" }>[];

describe("composeResults", () => {
  test("result items keep the ranked order", () => {
    const r = ranked(5);
    const out = composeResults(r, null, null, false);
    expect(results(out).map((x) => x.item.id)).toEqual(r.map((x) => x.id));
  });

  test("result ranks run 1..n", () => {
    const out = composeResults(ranked(5), null, ad, false);
    expect(results(out).map((x) => x.rank)).toEqual([1, 2, 3, 4, 5]);
  });

  test("no result is dropped", () => {
    const out = composeResults(ranked(7), v("v2"), ad, false);
    expect(results(out)).toHaveLength(7);
  });

  test("featured also in ranked keeps its own rank", () => {
    const r = ranked(4);
    const out = composeResults(r, r[2], null, false);
    const hit = results(out).find((x) => x.item.id === "v3");
    expect(hit?.rank).toBe(3);
  });

  test("featured non-null gives exactly one featured item", () => {
    const out = composeResults(ranked(3), v("f"), null, false);
    expect(out.filter((x) => x.kind === "featured")).toHaveLength(1);
  });

  test("featured item is the first element", () => {
    const out = composeResults(ranked(3), v("f"), ad, false);
    expect(out[0].kind).toBe("featured");
  });

  test("featured null gives no featured item", () => {
    const out = composeResults(ranked(3), null, ad, false);
    expect(out.some((x) => x.kind === "featured")).toBe(false);
  });

  test("free Player with ad gets exactly one ad", () => {
    const out = composeResults(ranked(6), null, ad, false);
    expect(out.filter((x) => x.kind === "ad")).toHaveLength(1);
  });

  test("ad sits right after the 3rd result", () => {
    const out = composeResults(ranked(6), v("f"), ad, false);
    const idx = out.findIndex((x) => x.kind === "ad");
    expect(out[idx - 1]).toMatchObject({ kind: "result", rank: 3 });
  });

  test("ad is last when fewer than 3 results", () => {
    const out = composeResults(ranked(2), null, ad, false);
    expect(out[out.length - 1].kind).toBe("ad");
  });

  test("ad is last when exactly 0 results with a featured", () => {
    const out = composeResults([], v("f"), ad, false);
    expect(out.map((x) => x.kind)).toEqual(["featured", "ad"]);
  });

  test("Premium gets no ad", () => {
    const out = composeResults(ranked(6), null, ad, true);
    expect(out.some((x) => x.kind === "ad")).toBe(false);
  });

  test("null ad gives no ad item", () => {
    const out = composeResults(ranked(6), null, null, false);
    expect(out.some((x) => x.kind === "ad")).toBe(false);
  });

  test("empty ranked, no featured, free Player gives only the ad", () => {
    const out = composeResults([], null, ad, false);
    expect(out).toEqual([{ kind: "ad", card: ad }]);
  });

  test("ad item carries the given card", () => {
    const out = composeResults(ranked(4), null, ad, false);
    const found = out.find((x) => x.kind === "ad");
    expect(found && found.kind === "ad" && found.card === ad).toBe(true);
  });

  test("privacy contract: takes exactly 4 arguments", () => {
    expect(composeResults.length).toBe(4);
  });
});

describe("pickSponsoredCard", () => {
  const cards = [
    { id: "g", sport: null },
    { id: "b", sport: "basketball" },
    { id: "t", sport: "tennis" },
    { id: "b2", sport: "basketball" },
  ];

  test("returns the first card matching the sport", () => {
    expect(pickSponsoredCard(cards, "basketball")?.id).toBe("b");
  });

  test("sport match wins over an earlier generic card", () => {
    expect(pickSponsoredCard(cards, "tennis")?.id).toBe("t");
  });

  test("falls back to the first generic card when no sport matches", () => {
    const two = [...cards, { id: "g2", sport: null }];
    expect(pickSponsoredCard(two, "golf")?.id).toBe("g");
  });

  test("null sport returns the generic card", () => {
    expect(pickSponsoredCard(cards, null)?.id).toBe("g");
  });

  test("returns null when nothing matches and no generic card", () => {
    expect(pickSponsoredCard([{ id: "t", sport: "tennis" }], "golf")).toBeNull();
  });

  test("returns null for an empty list", () => {
    expect(pickSponsoredCard([], "tennis")).toBeNull();
  });

  test("privacy contract: takes exactly 2 arguments", () => {
    expect(pickSponsoredCard.length).toBe(2);
  });
});
