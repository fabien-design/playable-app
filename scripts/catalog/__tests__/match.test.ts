/** @jest-environment node */
import { findMatch, normName, parkQuery, slugId } from "../match";
import { geocodeQueue } from "../geocodeQueue";

describe("slugId", () => {
  it("slugifies simple names", () => {
    expect(slugId("Polcari Playground") === "polcari-playground").toBe(true);
    expect(slugId("Malcolm X Park") === "malcolm-x-park").toBe(true);
  });
  it("removes accents and punctuation, single dashes, trimmed", () => {
    expect(slugId("Café  Élan -- Park!") === "cafe-elan-park").toBe(true);
    expect(slugId("  --Hello, World--  ") === "hello-world").toBe(true);
  });
});

describe("normName", () => {
  it("drops generic words and punctuation", () => {
    expect(normName("Polcari Playground") === normName("polcari park")).toBe(true);
    expect(normName("Smith Courts") === normName("Smith, Field")).toBe(true);
    expect(normName("Smith Park") !== normName("Jones Park")).toBe(true);
  });
  it("is lowercase and trimmed", () => {
    expect(normName("  Polcari   Playground ") === "polcari").toBe(true);
  });
});

describe("findMatch", () => {
  const existing = [
    { id: "a", name: "Polcari Park", lat: 42.3, lng: -71.0 },
    { id: "b", name: "Other Field", lat: 42.4, lng: -71.1 },
  ];
  it("matches by normalized name", () => {
    expect(findMatch({ name: "Polcari Playground" }, existing)?.id === "a").toBe(true);
  });
  it("matches nearest within 100 m", () => {
    expect(findMatch({ name: "Zzz", lat: 42.4005, lng: -71.1 }, existing)?.id === "b").toBe(true);
  });
  it("does not match at 222 m", () => {
    expect(findMatch({ name: "Zzz", lat: 42.402, lng: -71.1 }, existing) === null).toBe(true);
  });
  it("returns null without coords or name match", () => {
    expect(findMatch({ name: "Zzz" }, existing) === null).toBe(true);
  });
  it("name match wins over distance", () => {
    const m = findMatch({ name: "Polcari Playground", lat: 42.4, lng: -71.1 }, existing);
    expect(m?.id === "a").toBe(true);
  });
});

describe("parkQuery", () => {
  it("builds queries", () => {
    expect(parkQuery("Polcari Playground", "Downtown Boston") === "Polcari Playground, Boston, MA").toBe(true);
    expect(parkQuery("Smith Playground", "Allston-Brighton") === "Smith Playground, Boston, MA").toBe(true);
    expect(parkQuery("Sennott Park", "Cambridge") === "Sennott Park, Cambridge, MA").toBe(true);
    expect(parkQuery("Waldstein Playground", "Brookline") === "Waldstein Playground, Brookline, MA").toBe(true);
  });
  it("handles empty or Boston neighborhood", () => {
    expect(parkQuery("Polcari Playground", null) === "Polcari Playground, Boston, MA").toBe(true);
    expect(parkQuery("Polcari Playground", "") === "Polcari Playground, Boston, MA").toBe(true);
    expect(parkQuery("Polcari Playground", "Boston") === "Polcari Playground, Boston, MA").toBe(true);
  });
});

describe("geocodeQueue", () => {
  it("returns [] for empty input without calling geocode", async () => {
    const g = jest.fn();
    const r = await geocodeQueue([], g);
    expect(r.length === 0 && g.mock.calls.length === 0).toBe(true);
  });
  it("keeps order, never overlaps, spaces calls", async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    const waits: number[] = [];
    let t = 0;
    const g = async (n: number) => {
      inFlight++;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await Promise.resolve();
      inFlight--;
      return n * 2;
    };
    const r = await geocodeQueue([1, 2, 3], g, {
      delayMs: 500,
      sleep: async (ms) => {
        waits.push(ms);
        t += ms;
      },
      now: () => t,
    });
    expect(r.join(",") === "2,4,6").toBe(true);
    expect(maxInFlight === 1).toBe(true);
    expect(waits.reduce((a, b) => a + b, 0) >= 1000).toBe(true);
  });
  it("does not sleep before the first call", async () => {
    const waits: number[] = [];
    let slept = false;
    let firstCalled = false;
    let sleptBeforeFirst = false;
    await geocodeQueue(
      [1],
      async () => {
        firstCalled = true;
        return 1;
      },
      {
        delayMs: 500,
        sleep: async (ms) => {
          waits.push(ms);
          slept = true;
          if (!firstCalled) sleptBeforeFirst = true;
        },
        now: () => 0,
      },
    );
    expect(sleptBeforeFirst === false).toBe(true);
    expect(slept === false).toBe(true);
  });
  it("turns throws and rejects into null and continues", async () => {
    const g = async (n: number) => {
      if (n === 1) throw new Error("boom");
      if (n === 2) return Promise.reject(new Error("rej"));
      return n;
    };
    const r = await geocodeQueue([1, 2, 3], g, { delayMs: 0, sleep: async () => {} });
    expect(r[0] === null && r[1] === null && r[2] === 3).toBe(true);
  });
  it("handles a synchronously throwing geocode", async () => {
    const g = ((n: number) => {
      if (n === 1) throw new Error("sync");
      return Promise.resolve(n);
    }) as (n: number) => Promise<number | null>;
    const r = await geocodeQueue([1, 2], g, { delayMs: 0, sleep: async () => {} });
    expect(r[0] === null && r[1] === 2).toBe(true);
  });
});
