import { fireEvent, render, screen } from "@testing-library/react-native";

import { SegmentedControl } from "../SegmentedControl";

const OPTIONS = [
  { value: "today", label: "Today" },
  { value: "week", label: "This week" },
] as const;

describe("SegmentedControl", () => {
  it("keeps each label whole and on one line whether selected or not", async () => {
    const onChange = jest.fn();
    const { rerender } = await render(<SegmentedControl options={OPTIONS} value="today" onChange={onChange} />);
    const before = screen.getByText("This week");
    expect(before.props.numberOfLines).toBe(1);

    fireEvent.press(screen.getByRole("tab", { name: "This week" }));
    expect(onChange).toHaveBeenCalledWith("week");

    await rerender(<SegmentedControl options={OPTIONS} value="week" onChange={onChange} />);
    const after = screen.getByText("This week");
    expect(after.props.numberOfLines).toBe(1);
    expect(screen.getByRole("tab", { name: "This week" }).props.accessibilityState).toMatchObject({ selected: true });
  });
});
