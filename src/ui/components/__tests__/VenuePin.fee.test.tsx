import { render, screen } from "@testing-library/react-native";

import { VenuePin } from "../VenuePin";

describe("VenuePin paid badge", () => {
  it("shows a $ badge when paid", async () => {
    await render(<VenuePin sport="basketball" paid />);
    expect(screen.getByText("$")).toBeTruthy();
  });

  it("shows no $ badge by default", async () => {
    await render(<VenuePin sport="basketball" />);
    expect(screen.queryByText("$")).toBeNull();
  });

  it("hides the $ badge when dimmed", async () => {
    await render(<VenuePin sport="basketball" paid dimmed />);
    expect(screen.queryByText("$")).toBeNull();
  });
});
