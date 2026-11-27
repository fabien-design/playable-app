import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { AddTabButton } from "../AddTabButton";

describe("AddTabButton", () => {
  it("calls onPress once when pressed", async () => {
    const onPress = jest.fn();
    await render(<AddTabButton onPress={onPress} />);
    await fireEvent.press(screen.getByRole("button", { name: "Add a Venue from a source" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("has a touch target of at least 44 pt", async () => {
    await render(<AddTabButton onPress={jest.fn()} />);
    const style = StyleSheet.flatten(screen.getByRole("button", { name: "Add a Venue from a source" }).props.style);
    expect(style.width).toBeGreaterThanOrEqual(44);
    expect(style.height).toBeGreaterThanOrEqual(44);
  });
});
