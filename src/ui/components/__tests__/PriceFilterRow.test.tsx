import { fireEvent, render, screen } from "@testing-library/react-native";

import { PriceFilterRow } from "../PriceFilterRow";

describe("PriceFilterRow", () => {
  it("shows the header and three radio options with visible text", async () => {
    await render(<PriceFilterRow value="any" onChange={jest.fn()} />);
    expect(screen.getByText("Price")).toBeTruthy();
    for (const name of ["Any price", "Free", "Paid"]) {
      expect(screen.getByRole("radio", { name })).toBeTruthy();
      expect(screen.getByText(name)).toBeTruthy();
    }
  });

  it("marks only the selected option as checked", async () => {
    await render(<PriceFilterRow value="free" onChange={jest.fn()} />);
    const checked = (name: string) => screen.getByRole("radio", { name }).props.accessibilityState.checked;
    expect(checked("Free")).toBe(true);
    expect(checked("Any price")).toBe(false);
    expect(checked("Paid")).toBe(false);
  });

  it("calls onChange with the pressed value", async () => {
    const onChange = jest.fn();
    await render(<PriceFilterRow value="any" onChange={onChange} />);
    await fireEvent.press(screen.getByRole("radio", { name: "Paid" }));
    expect(onChange).toHaveBeenCalledWith("paid");
  });

  it("calls onChange even for the already selected option", async () => {
    const onChange = jest.fn();
    await render(<PriceFilterRow value="paid" onChange={onChange} />);
    await fireEvent.press(screen.getByRole("radio", { name: "Paid" }));
    expect(onChange).toHaveBeenCalledWith("paid");
  });
});
