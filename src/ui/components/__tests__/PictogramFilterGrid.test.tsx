import { fireEvent, render, screen } from "@testing-library/react-native";

import { PICTOGRAM_KEYS, PICTOGRAMS, type PictogramKey } from "../../../domain/catalog";
import { togglePictogramKey } from "../../../domain/pictogramFilters";
import { PictogramFilterGrid } from "../PictogramFilterGrid";

const LOCK_NAME = "Save filters: Premium feature. Opens Premium.";

function label(key: PictogramKey): string {
  return PICTOGRAMS.find((p) => p.key === key)!.label;
}

async function setup(
  over: Partial<{ value: PictogramKey[]; isPremium: boolean }> = {},
) {
  const onChange = jest.fn();
  const onLockedPress = jest.fn();
  await render(
    <PictogramFilterGrid
      value={over.value ?? []}
      onChange={onChange}
      isPremium={over.isPremium ?? false}
      onLockedPress={onLockedPress}
    />,
  );
  return { onChange, onLockedPress };
}

describe("PictogramFilterGrid", () => {
  it("shows the Accessibility header", async () => {
    await setup();
    expect(screen.getByText("Accessibility")).toBeTruthy();
  });

  it("renders one checkbox per pictogram key", async () => {
    await setup();
    expect(screen.getAllByRole("checkbox")).toHaveLength(PICTOGRAM_KEYS.length);
  });

  it.each(PICTOGRAM_KEYS.map((k) => [k]))("shows the text label for %s", async (key) => {
    await setup();
    expect(screen.getAllByText(label(key)).length).toBeGreaterThan(0);
  });

  it.each(PICTOGRAM_KEYS.map((k) => [k]))("%s toggle is named by its label", async (key) => {
    await setup();
    expect(screen.getByLabelText(label(key)).props.accessibilityRole).toBe("checkbox");
  });

  it("marks only the selected keys as checked", async () => {
    await setup({ value: ["path", "parking"] });
    const checked = PICTOGRAM_KEYS.filter(
      (k) => screen.getByLabelText(label(k)).props.accessibilityState?.checked === true,
    );
    expect(checked).toEqual(["path", "parking"]);
  });

  it("marks every toggle unchecked when value is empty", async () => {
    await setup({ value: [] });
    const anyChecked = PICTOGRAM_KEYS.some(
      (k) => screen.getByLabelText(label(k)).props.accessibilityState?.checked === true,
    );
    expect(anyChecked).toBe(false);
  });

  it("calls onChange with the toggled value when a toggle is pressed", async () => {
    const value: PictogramKey[] = ["path"];
    const { onChange } = await setup({ value });
    await fireEvent.press(screen.getByLabelText(label("toilets")));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(togglePictogramKey(value, "toilets"));
  });

  it("removes a key when a checked toggle is pressed", async () => {
    const { onChange } = await setup({ value: ["path", "toilets"] });
    await fireEvent.press(screen.getByLabelText(label("path")));
    expect(onChange).toHaveBeenCalledWith(["toilets"]);
  });

  it("explains that only a Yes confirmed by a Player passes", async () => {
    await setup();
    expect(screen.getByText(/confirmed by a Player/)).toBeTruthy();
  });

  it("still calls onChange for a free Player", async () => {
    const { onChange, onLockedPress } = await setup({ isPremium: false });
    await fireEvent.press(screen.getByLabelText(label("entrance")));
    expect(onChange).toHaveBeenCalledWith(["entrance"]);
    expect(onLockedPress).not.toHaveBeenCalled();
  });

  it("shows no lock on the toggles for a free Player", async () => {
    await setup({ isPremium: false });
    expect(screen.getAllByLabelText(/Premium feature\. Opens Premium\./)).toHaveLength(1);
  });

  it("shows the Save filters lock for a free Player", async () => {
    await setup({ isPremium: false });
    expect(screen.getByLabelText(LOCK_NAME)).toBeTruthy();
  });

  it("calls onLockedPress when the Save filters lock is pressed", async () => {
    const { onLockedPress, onChange } = await setup({ isPremium: false });
    await fireEvent.press(screen.getByLabelText(LOCK_NAME));
    expect(onLockedPress).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("shows the after-the-demo text for a Premium Player", async () => {
    await setup({ isPremium: true });
    expect(screen.getByText("Saved filters arrive after the demo.")).toBeTruthy();
  });

  it("shows no lock for a Premium Player", async () => {
    await setup({ isPremium: true });
    expect(screen.queryByLabelText(LOCK_NAME)).toBeNull();
  });

  it("does not show the after-the-demo text for a free Player", async () => {
    await setup({ isPremium: false });
    expect(screen.queryByText("Saved filters arrive after the demo.")).toBeNull();
  });

  it("shows the Clear button when value is non-empty", async () => {
    await setup({ value: ["path"] });
    expect(screen.getByLabelText("Clear accessibility filters")).toBeTruthy();
  });

  it("calls onChange with an empty list when Clear is pressed", async () => {
    const { onChange } = await setup({ value: ["path", "parking"] });
    await fireEvent.press(screen.getByLabelText("Clear accessibility filters"));
    expect(onChange).toHaveBeenCalledWith([]);
  });

  it("hides the Clear button when value is empty", async () => {
    await setup({ value: [] });
    expect(screen.queryByLabelText("Clear accessibility filters")).toBeNull();
  });
});
