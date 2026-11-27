import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { Button } from "../Button";

describe("Button label", () => {
  it("is center aligned", async () => {
    await render(<Button label="Report a problem" onPress={() => {}} />);
    const style = StyleSheet.flatten(screen.getByText("Report a problem").props.style);
    expect(style.textAlign).toBe("center");
  });
});
