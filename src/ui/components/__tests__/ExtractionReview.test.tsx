import { fireEvent, render, screen } from "@testing-library/react-native";

import type { VenueExtraction } from "@/ai/extraction";

import { ExtractionReview } from "../ExtractionReview";

const extraction: VenueExtraction = {
  venues: [
    {
      name: "Riverside Court",
      sports: ["basketball"],
      facts: [
        { field: "path", value: "yes", confidence: 0.8, quote: "step-free entrance" },
        { field: "surface", value: "partial", confidence: 0.55, quote: "mostly smooth asphalt" },
        { field: "hours", value: "no", confidence: 0.3, quote: "closed on Sundays" },
      ],
      events: [],
    },
  ],
} as VenueExtraction;

const empty = { venues: [] } as VenueExtraction;

function setup(e: VenueExtraction = extraction) {
  const onConfirm = jest.fn();
  const onCancel = jest.fn();
  return { onConfirm, onCancel, element: (
    <ExtractionReview extraction={e} sourceName="City Parks Flyer" onConfirm={onConfirm} onCancel={onCancel} />
  ) };
}

describe("ExtractionReview", () => {
  it("shows the extracted Venue name", async () => {
    await render(setup().element);
    expect(screen.getByText("Riverside Court")).toBeTruthy();
  });

  it("shows the pictogram label of a fact", async () => {
    await render(setup().element);
    expect(screen.getByText("Accessible route")).toBeTruthy();
  });

  it("labels an hours fact as Hours", async () => {
    await render(setup().element);
    expect(screen.getByText("Hours")).toBeTruthy();
  });

  it("shows the value in words", async () => {
    await render(setup().element);
    expect(screen.getByText("Yes")).toBeTruthy();
    expect(screen.getByText("Partial")).toBeTruthy();
    expect(screen.getByText("No")).toBeTruthy();
  });

  it("shows the confidence as a percent", async () => {
    await render(setup().element);
    expect(screen.getByText("80%")).toBeTruthy();
  });

  it("shows the quote inside quotation marks", async () => {
    await render(setup().element);
    expect(screen.getByText("“step-free entrance”")).toBeTruthy();
  });

  it("shows where the AI read the facts", async () => {
    await render(setup().element);
    expect(screen.getByText("Read by AI from City Parks Flyer")).toBeTruthy();
  });

  it("says AI facts are estimates", async () => {
    await render(setup().element);
    expect(screen.getByText(/estimate/i)).toBeTruthy();
  });

  it("has each fact switched on by default", async () => {
    await render(setup().element);
    expect(screen.getByLabelText("Accessible route: Yes", { exact: false })).toBeTruthy();
    const toggle = screen.getByLabelText("Accessible route: Yes");
    expect(toggle.props.accessibilityState.checked).toBe(true);
  });

  it("switches a fact off when pressed", async () => {
    await render(setup().element);
    await fireEvent.press(screen.getByLabelText("Accessible route: Yes"));
    expect(screen.getByLabelText("Accessible route: Yes").props.accessibilityState.checked).toBe(false);
  });

  it("confirms with every fact when none was switched off", async () => {
    const { element, onConfirm } = setup();
    await render(element);
    await fireEvent.press(screen.getByLabelText("Add to map"));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm.mock.calls[0][0].venues[0].facts).toHaveLength(3);
  });

  it("confirms only the facts still switched on", async () => {
    const { element, onConfirm } = setup();
    await render(element);
    await fireEvent.press(screen.getByLabelText("Court surface: Partial"));
    await fireEvent.press(screen.getByLabelText("Add to map"));
    const facts = onConfirm.mock.calls[0][0].venues[0].facts;
    expect(facts.map((f: { field: string }) => f.field)).toEqual(["path", "hours"]);
  });

  it("keeps the Venue name in the confirmed extraction", async () => {
    const { element, onConfirm } = setup();
    await render(element);
    await fireEvent.press(screen.getByLabelText("Add to map"));
    expect(onConfirm.mock.calls[0][0].venues[0].name).toBe("Riverside Court");
  });

  it("confirms a value shaped like VenueExtraction", async () => {
    const { element, onConfirm } = setup();
    await render(element);
    await fireEvent.press(screen.getByLabelText("Add to map"));
    const arg = onConfirm.mock.calls[0][0];
    expect(Array.isArray(arg.venues)).toBe(true);
    expect(typeof arg.venues[0].name).toBe("string");
    expect(Array.isArray(arg.venues[0].facts)).toBe(true);
    expect(arg.venues[0].facts[0]).toEqual(extraction.venues[0].facts[0]);
  });

  it("disables Add to map when no fact is on", async () => {
    const { element, onConfirm } = setup();
    await render(element);
    await fireEvent.press(screen.getByLabelText("Accessible route: Yes"));
    await fireEvent.press(screen.getByLabelText("Court surface: Partial"));
    await fireEvent.press(screen.getByLabelText("Hours: No"));
    await fireEvent.press(screen.getByLabelText("Add to map"));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Add to map").props.accessibilityState?.disabled).toBe(true);
  });

  it("calls onCancel when Cancel is pressed", async () => {
    const { element, onCancel } = setup();
    await render(element);
    await fireEvent.press(screen.getByText("Cancel"));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("says AI could not read the source when there is no Venue", async () => {
    await render(setup(empty).element);
    expect(screen.getByText("AI could not read this source")).toBeTruthy();
  });

  it("offers no Add to map when there is no Venue", async () => {
    await render(setup(empty).element);
    expect(screen.queryByLabelText("Add to map")).toBeNull();
  });

  it("shows the venue summary and a no-facts message for a Venue without facts", async () => {
    const noFacts = {
      venues: [{ name: "Cutillo Park", sports: ["basketball"], indoor: false, accessType: "public", facts: [], events: [] }],
    } as unknown as VenueExtraction;
    await render(setup(noFacts).element);
    expect(screen.getByText(/Cutillo Park/)).toBeTruthy();
    expect(screen.getByText(/Basketball/)).toBeTruthy();
    expect(screen.getByText(/Outdoor/)).toBeTruthy();
    expect(screen.getByText(/Public/)).toBeTruthy();
    expect(screen.getByText(/AI read this page but found no accessibility facts on it/)).toBeTruthy();
    expect(screen.queryByText("AI could not read this source")).toBeNull();
  });

  it("still offers an enabled Add to map for a Venue without facts", async () => {
    const noFacts = { venues: [{ ...extraction.venues[0], facts: [] }] } as VenueExtraction;
    const { element, onConfirm } = setup(noFacts);
    await render(element);
    await fireEvent.press(screen.getByLabelText("Add to map"));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    const v = onConfirm.mock.calls[0][0].venues[0];
    expect(v.name === "Riverside Court" && v.facts.length === 0).toBe(true);
  });

  describe("placements", () => {
    const withPlacements = (placements: ({ lat: number; lng: number; label: string } | null)[], onMovePin = jest.fn(), onConfirm = jest.fn()) => (
      <ExtractionReview extraction={extraction} sourceName="City Parks Flyer" onConfirm={onConfirm} onCancel={jest.fn()} placements={placements} onMovePin={onMovePin} />
    );

    it("shows the placement label", async () => {
      await render(withPlacements([{ lat: 1, lng: 2, label: "16 Stillman St, Boston" }]));
      expect(screen.getByText(/Placed at: 16 Stillman St, Boston/)).toBeTruthy();
    });

    it("shows Not placed yet when the placement is null", async () => {
      await render(withPlacements([null]));
      expect(screen.getByText(/Not placed yet/)).toBeTruthy();
    });

    it("calls onMovePin with the venue index", async () => {
      const onMovePin = jest.fn();
      await render(withPlacements([null], onMovePin));
      await fireEvent.press(screen.getByLabelText("Move pin for Riverside Court"));
      expect(onMovePin).toHaveBeenCalledWith(0);
    });

    it("keeps Add to map enabled when a placement is null", async () => {
      const onConfirm = jest.fn();
      await render(withPlacements([null], jest.fn(), onConfirm));
      await fireEvent.press(screen.getByLabelText("Add to map"));
      expect(onConfirm).toHaveBeenCalledTimes(1);
    });

    it("shows no placement UI without placements", async () => {
      await render(setup().element);
      expect(screen.queryByText(/Placed at/)).toBeNull();
      expect(screen.queryByText(/Not placed yet/)).toBeNull();
      expect(screen.queryByLabelText("Move pin for Riverside Court")).toBeNull();
    });
  });
});
