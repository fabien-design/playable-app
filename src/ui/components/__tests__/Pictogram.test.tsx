import { render, screen } from "@testing-library/react-native";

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
