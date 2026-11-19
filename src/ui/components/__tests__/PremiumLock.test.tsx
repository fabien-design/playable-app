import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { PremiumLock } from "../PremiumLock";

describe("PremiumLock", () => {
  it("shows the visible text Premium", async () => {
    await render(<PremiumLock label="Advanced filters" onPress={() => {}} />);
    expect(screen.getByText("Premium")).toBeTruthy();
  });

  it("shows the label", async () => {
    await render(<PremiumLock label="Advanced filters" onPress={() => {}} />);
    expect(screen.getByText("Advanced filters")).toBeTruthy();
  });

  it("is a button with the full accessibility label", async () => {
    await render(<PremiumLock label="Advanced filters" onPress={() => {}} />);
    const button = screen.getByLabelText("Advanced filters: Premium feature. Opens Premium.");
    expect(button.props.accessibilityRole).toBe("button");
  });

  it("calls onPress once when pressed", async () => {
    const onPress = jest.fn();
    await render(<PremiumLock label="Advanced filters" onPress={onPress} />);
    fireEvent.press(screen.getByLabelText("Advanced filters: Premium feature. Opens Premium."));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("has a touch target of at least 44 pt", async () => {
    await render(<PremiumLock label="Advanced filters" onPress={() => {}} />);
    const button = screen.getByLabelText("Advanced filters: Premium feature. Opens Premium.");
    const style = StyleSheet.flatten(button.props.style) ?? {};
    const hit = button.props.hitSlop;
    const slop = typeof hit === "number" ? hit : Math.min(hit?.top ?? 0, hit?.bottom ?? 0);
    const minHeight = typeof style.minHeight === "number" ? style.minHeight : 0;
    const height = typeof style.height === "number" ? style.height : 0;
    expect(Math.max(minHeight, height) + slop * 2 >= 44).toBe(true);
  });
});
