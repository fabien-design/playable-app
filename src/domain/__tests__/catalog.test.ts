import glyphs from "@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/MaterialCommunityIcons.json";

import {
  HOURS_QUESTION,
  PICTOGRAM_KEYS,
  PICTOGRAMS,
  SPORT_KEYS,
  SPORTS,
  getPictogram,
  getSport,
  isPictogramKey,
  isSportKey,
} from "../catalog";

const iconExists = (name: string) => Object.prototype.hasOwnProperty.call(glyphs, name);

describe("catalog: Accessibility pictograms", () => {
  it("has exactly 12 pictograms with unique keys", () => {
    expect(PICTOGRAMS).toHaveLength(12);
    expect(new Set(PICTOGRAMS.map((p) => p.key)).size).toBe(12);
    expect(PICTOGRAM_KEYS).toEqual(PICTOGRAMS.map((p) => p.key));
  });

  it("uses the keys and labels of docs/DESIGN.md in grid order", () => {
    expect(PICTOGRAMS.map((p) => [p.key, p.label])).toEqual([
      ["path", "Accessible route"],
      ["entrance", "Gate & entrance"],
      ["surface", "Court surface"],
      ["toilets", "Accessible restroom"],
      ["changing_rooms", "Changing rooms"],
      ["parking", "Accessible parking"],
      ["seating", "Seating space"],
      ["lighting", "Lighting"],
      ["low_vision", "Low-vision aids"],
      ["deaf_hoh", "Deaf & hard of hearing"],
      ["sensory", "Quiet & sensory"],
      ["adapted_equipment", "Adaptive equipment"],
    ]);
  });

  it("gives every pictogram a description, a question and an existing icon", () => {
    for (const p of PICTOGRAMS) {
      expect(p.description.length).toBeGreaterThan(10);
      expect(p.question.endsWith("?")).toBe(true);
      expect(iconExists(p.icon)).toBe(true);
    }
  });

  it("offers one-tap answers ending with a Not sure option that gives no observation", () => {
    for (const p of PICTOGRAMS) {
      expect(p.options.map((o) => o.value)).toEqual(["yes", "partial", "no", null]);
      expect(p.options[3].label).toBe("Not sure");
    }
    expect(getPictogram("lighting").options.map((o) => o.label)).toEqual([
      "Good",
      "A bit dark",
      "No lights",
      "Not sure",
    ]);
  });

  it("uses the judgeability values of docs/DATA.md", () => {
    const j = Object.fromEntries(PICTOGRAMS.map((p) => [p.key, p.judgeability]));
    expect(j).toEqual({
      path: 1,
      entrance: 1,
      surface: 1,
      seating: 1,
      lighting: 1,
      sensory: 1,
      parking: 0.9,
      toilets: 0.8,
      changing_rooms: 0.7,
      adapted_equipment: 0.5,
      low_vision: 0.4,
      deaf_hoh: 0.4,
    });
    expect(HOURS_QUESTION.judgeability).toBe(1);
    expect(HOURS_QUESTION.options.map((o) => o.label)).toEqual(["Correct", "Wrong", "Not sure"]);
  });

  it("recognizes pictogram keys", () => {
    expect(isPictogramKey("lighting")).toBe(true);
    expect(isPictogramKey("hours")).toBe(false);
    expect(isPictogramKey("wifi")).toBe(false);
  });
});

describe("catalog: sports", () => {
  it("has unique keys, labels and existing icons", () => {
    expect(new Set(SPORTS.map((s) => s.key)).size).toBe(SPORTS.length);
    expect(SPORT_KEYS).toEqual(SPORTS.map((s) => s.key));
    for (const s of SPORTS) {
      expect(s.label.length).toBeGreaterThan(0);
      expect(iconExists(s.icon)).toBe(true);
    }
  });

  it("includes the sports of docs/DESIGN.md, adaptive ones flagged", () => {
    expect(SPORT_KEYS).toEqual(
      expect.arrayContaining([
        "basketball",
        "tennis",
        "pickleball",
        "soccer",
        "volleyball",
        "running",
        "swimming",
        "skateboarding",
        "fitness",
        "wheelchair_basketball",
        "boccia",
      ]),
    );
    expect(getSport("wheelchair_basketball").adaptive).toBe(true);
    expect(getSport("boccia").adaptive).toBe(true);
    expect(getSport("basketball").adaptive).toBe(false);
    expect(isSportKey("curling")).toBe(false);
  });
});
