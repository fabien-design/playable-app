import { render, screen } from "@testing-library/react-native";

import { PlacePin } from "../PlacePin";

describe("PlacePin", () => {
  it("labels home", async () => {
    await render(<PlacePin kind="home" />);
    expect(screen.getByText("Home")).toBeTruthy();
  });
  it("labels work", async () => {
    await render(<PlacePin kind="work" />);
    expect(screen.getByText("Work")).toBeTruthy();
  });
});
