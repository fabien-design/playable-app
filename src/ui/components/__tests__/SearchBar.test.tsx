import { fireEvent, render, screen } from "@testing-library/react-native";

import { SearchBar } from "../SearchBar";

const HINT = "Tap the mic on your keyboard to speak";

function bar(value: string, extra: { onFocus?: () => void; onBlur?: () => void } = {}) {
  return <SearchBar value={value} onChangeText={jest.fn()} onSubmit={jest.fn()} onClear={jest.fn()} {...extra} />;
}

describe("SearchBar mic hint", () => {
  it("does not show the hint before focus", async () => {
    await render(bar(""));
    expect(screen.queryByText(HINT) === null).toBe(true);
  });

  it("shows the hint as text when focused and empty", async () => {
    await render(bar(""));
    await fireEvent(screen.getByLabelText("Search Venues"), "focus");
    expect(screen.queryByText(HINT) !== null).toBe(true);
  });

  it("hides the hint when focused but value is non-empty", async () => {
    const { rerender } = await render(bar(""));
    await fireEvent(screen.getByLabelText("Search Venues"), "focus");
    await rerender(bar("lit court"));
    expect(screen.queryByText(HINT) === null).toBe(true);
  });

  it("hides the hint again after blur", async () => {
    await render(bar(""));
    const input = screen.getByLabelText("Search Venues");
    await fireEvent(input, "focus");
    await fireEvent(input, "blur");
    expect(screen.queryByText(HINT) === null).toBe(true);
  });

  it("still calls the onFocus prop on focus", async () => {
    const onFocus = jest.fn();
    await render(bar("", { onFocus }));
    await fireEvent(screen.getByLabelText("Search Venues"), "focus");
    expect(onFocus).toHaveBeenCalledTimes(1);
  });

  it("still calls the onBlur prop on blur", async () => {
    const onBlur = jest.fn();
    await render(bar("", { onBlur }));
    await fireEvent(screen.getByLabelText("Search Venues"), "blur");
    expect(onBlur).toHaveBeenCalledTimes(1);
  });
});
