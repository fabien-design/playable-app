import { fireEvent, render, screen } from "@testing-library/react-native";

import { getSport, SPORT_KEYS } from "../../../domain/catalog";
import { DISTANCE_OPTIONS, distanceLabel, EMPTY_GROUP_FILTER, type GroupFilter } from "../../../domain/groupFilters";
import { GroupFilterBar } from "../GroupFilterBar";

const SPORTS = [SPORT_KEYS[0], SPORT_KEYS[1], SPORT_KEYS[2]];
const label = (k: (typeof SPORT_KEYS)[number]) => getSport(k).label;

async function setup(value: GroupFilter = EMPTY_GROUP_FILTER) {
  const onChange = jest.fn();
  await render(<GroupFilterBar value={value} onChange={onChange} sports={SPORTS} />);
  return onChange;
}

describe("GroupFilterBar", () => {
  it("shows an All sports chip and one chip per sport", async () => {
    await setup();
    expect(screen.queryByRole("button", { name: "All sports" }) !== null).toBe(true);
    for (const k of SPORTS) {
      expect(screen.queryByRole("button", { name: label(k) }) !== null).toBe(true);
    }
  });

  it("pressing a sport chip sets the sport and keeps other fields", async () => {
    const onChange = await setup({ sport: null, maxMi: 3, adaptiveOnly: true });
    await fireEvent.press(screen.getByRole("button", { name: label(SPORTS[1]) }));
    expect(onChange).toHaveBeenCalledWith({ sport: SPORTS[1], maxMi: 3, adaptiveOnly: true });
  });

  it("pressing All sports sets sport to null", async () => {
    const onChange = await setup({ sport: SPORTS[0], maxMi: null, adaptiveOnly: false });
    await fireEvent.press(screen.getByRole("button", { name: "All sports" }));
    expect(onChange).toHaveBeenCalledWith({ sport: null, maxMi: null, adaptiveOnly: false });
  });

  it("marks the selected sport chip as selected and others not", async () => {
    await setup({ sport: SPORTS[0], maxMi: null, adaptiveOnly: false });
    const sel = screen.getByRole("button", { name: label(SPORTS[0]) });
    const other = screen.getByRole("button", { name: label(SPORTS[1]) });
    expect(sel.props.accessibilityState?.selected === true).toBe(true);
    expect(other.props.accessibilityState?.selected === true).toBe(false);
  });

  it("shows one chip per distance option", async () => {
    await setup();
    for (const mi of DISTANCE_OPTIONS) {
      expect(screen.queryByRole("button", { name: distanceLabel(mi) }) !== null).toBe(true);
    }
  });

  it("pressing a distance chip sets maxMi", async () => {
    const onChange = await setup();
    await fireEvent.press(screen.getByRole("button", { name: "5 mi" }));
    expect(onChange).toHaveBeenCalledWith({ ...EMPTY_GROUP_FILTER, maxMi: 5 });
  });

  it("pressing Any distance resets maxMi to null", async () => {
    const onChange = await setup({ sport: null, maxMi: 3, adaptiveOnly: false });
    await fireEvent.press(screen.getByRole("button", { name: "Any distance" }));
    expect(onChange).toHaveBeenCalledWith({ ...EMPTY_GROUP_FILTER, maxMi: null });
  });

  it("pressing Adaptive only turns adaptiveOnly on", async () => {
    const onChange = await setup();
    await fireEvent.press(screen.getByLabelText("Adaptive only"));
    expect(onChange).toHaveBeenCalledWith({ ...EMPTY_GROUP_FILTER, adaptiveOnly: true });
  });

  it("pressing Adaptive only when on turns it off", async () => {
    const onChange = await setup({ sport: null, maxMi: null, adaptiveOnly: true });
    await fireEvent.press(screen.getByLabelText("Adaptive only"));
    expect(onChange).toHaveBeenCalledWith({ ...EMPTY_GROUP_FILTER, adaptiveOnly: false });
  });

  it("hides Clear filters when no filter is active", async () => {
    await setup();
    expect(screen.queryByRole("button", { name: "Clear filters" }) === null).toBe(true);
  });

  it("shows Clear filters when active and it resets to the empty filter", async () => {
    const onChange = await setup({ sport: SPORTS[0], maxMi: 3, adaptiveOnly: true });
    await fireEvent.press(screen.getByRole("button", { name: "Clear filters" }));
    expect(onChange).toHaveBeenCalledWith(EMPTY_GROUP_FILTER);
  });

  it("has no Premium text (free feature)", async () => {
    await setup({ sport: SPORTS[0], maxMi: 3, adaptiveOnly: true });
    expect(screen.queryByText(/premium/i) === null).toBe(true);
  });
});

describe("GroupFilterBar level chips (feedback round 1)", () => {
  it("pressing Level 2 sets the level and keeps other fields", async () => {
    const onChange = await setup({ sport: null, maxMi: 3, adaptiveOnly: false });
    await fireEvent.press(screen.getByRole("button", { name: "Level 2" }));
    expect(onChange).toHaveBeenCalledWith({ sport: null, maxMi: 3, adaptiveOnly: false, level: "level2" });
  });
  it("shows Beginner friendly and Any level", async () => {
    await setup();
    expect(screen.queryByRole("button", { name: "Beginner friendly" }) !== null).toBe(true);
    expect(screen.queryByRole("button", { name: "Any level" }) !== null).toBe(true);
  });
});
