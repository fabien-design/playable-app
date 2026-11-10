import { render, screen } from "@testing-library/react-native";

import { stateStyle } from "../../stateStyle";
import { colors } from "../../tokens";
import { Pictogram } from "../Pictogram";

describe("Pictogram", () => {
  it("labels its state in text, not only by color", async () => {
    await render(<Pictogram pictogram="lighting" state="partial" />);
    expect(screen.getByLabelText("Lighting: Partial")).toBeTruthy();
    expect(screen.getByText("Lighting")).toBeTruthy();
  });

  it("never reads an Unverified pictogram as accessible", async () => {
    await render(<Pictogram pictogram="toilets" state="unverified" estimated />);
    expect(screen.getByLabelText("Accessible restroom: Not verified")).toBeTruthy();
  });

  it("reads an unconfirmed Yes as estimated", async () => {
    await render(<Pictogram pictogram="path" state="yes" estimated size="sm" />);
    expect(screen.getByLabelText("Accessible route: Yes (estimated)")).toBeTruthy();
    expect(screen.queryByText("Accessible route")).toBeNull();
  });
});

describe("state colors", () => {
  it("never draws Unverified in a green (Yes) color", () => {
    const green = [colors.yes, colors.yesText, colors.yesBg];
    const u = stateStyle.unverified;
    expect([u.color, u.text, u.bg].some((c) => green.includes(c as never))).toBe(false);
    expect(u.color).toBe(colors.unverified);
  });
});
