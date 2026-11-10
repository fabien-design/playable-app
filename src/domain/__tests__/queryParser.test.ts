import { parseQuery } from "../queryParser";

describe("parseQuery (offline fallback)", () => {
  it("reads the demo sentence", () => {
    expect(parseQuery("lit court open after 8 pm, wheelchair accessible, near work")).toEqual({
      sports: ["basketball", "tennis"],
      lit: true,
      openAfter: "20:00",
      accessibility: ["path", "entrance", "surface"],
      near: "work",
    });
  });

  it("reads the deck sentences", () => {
    expect(parseQuery("Lit tennis court, open after 7 pm, wheelchair accessible, near work")).toEqual({
      sports: ["tennis"],
      lit: true,
      openAfter: "19:00",
      accessibility: ["path", "entrance", "surface"],
      near: "work",
    });
    expect(parseQuery("pickup basketball in Cambridge after 18h")).toEqual({
      sports: ["basketball"],
      accessibility: [],
      openAfter: "18:00",
      nearPlace: "Cambridge",
      wantsGroup: true,
    });
    expect(parseQuery("wheelchair basketball for beginners")).toEqual({
      sports: ["wheelchair_basketball"],
      accessibility: [],
      beginnerFriendly: true,
      adaptive: true,
    });
  });

  it("knows sport synonyms", () => {
    expect(parseQuery("shoot some hoops").sports).toEqual(["basketball"]);
    expect(parseQuery("7v7 soccer").sports).toEqual(["soccer"]);
    expect(parseQuery("lap swim").sports).toEqual(["swimming"]);
    expect(parseQuery("skatepark").sports).toEqual(["skateboarding"]);
    expect(parseQuery("bocce").sports).toEqual(["boccia"]);
    expect(parseQuery("a 5k run").sports).toEqual(["running"]);
  });

  it("reads lights, tonight, days and times", () => {
    expect(parseQuery("tennis tonight")).toMatchObject({ lit: true, day: "today" });
    expect(parseQuery("with lights")).toMatchObject({ lit: true });
    expect(parseQuery("pickleball tomorrow after 7:30pm")).toMatchObject({ day: "tomorrow", openAfter: "19:30" });
    expect(parseQuery("soccer on saturday after 10 am")).toMatchObject({ day: "sat", openAfter: "10:00" });
    expect(parseQuery("open after 19:00")).toMatchObject({ openAfter: "19:00" });
    expect(parseQuery("open after 8")).toMatchObject({ openAfter: "20:00" });
    expect(parseQuery("basketball open now")).toMatchObject({ openNow: true });
  });

  it("maps accessibility words to pictograms", () => {
    expect(parseQuery("accessible restroom and quiet").accessibility).toEqual(["toilets", "sensory"]);
    expect(parseQuery("step-free with parking").accessibility).toEqual(["path", "entrance", "parking"]);
    expect(parseQuery("deaf friendly, low vision").accessibility).toEqual(["low_vision", "deaf_hoh"]);
  });

  it("reads places, distances, price, indoor and groups", () => {
    expect(parseQuery("near me")).toMatchObject({ near: "me" });
    expect(parseQuery("close to home")).toMatchObject({ near: "home" });
    expect(parseQuery("in JP")).toMatchObject({ nearPlace: "Jamaica Plain" });
    expect(parseQuery("within 2 miles")).toMatchObject({ maxDistanceMi: 2 });
    expect(parseQuery("free indoor court")).toMatchObject({ freeOnly: true, indoor: true });
    expect(parseQuery("outdoor gym")).toMatchObject({ indoor: false, sports: ["fitness"] });
    expect(parseQuery("people to play with")).toMatchObject({ wantsGroup: true });
  });

  it("returns empty filters for an empty or unrelated sentence", () => {
    expect(parseQuery("")).toEqual({ sports: [], accessibility: [] });
    expect(parseQuery("hello there")).toEqual({ sports: [], accessibility: [] });
  });
});
