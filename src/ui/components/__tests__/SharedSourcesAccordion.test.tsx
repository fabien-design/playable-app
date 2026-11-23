import { fireEvent, render, screen } from "@testing-library/react-native";

import { SharedSourcesAccordion } from "../SharedSourcesAccordion";

const sources = [
  { url: "https://www.boston.gov/parks", name: "Boston Parks" },
  { url: "https://example.org/courts", name: "Example Courts" },
];

describe("SharedSourcesAccordion", () => {
  it("is collapsed initially with the count in the header", async () => {
    await render(<SharedSourcesAccordion sources={sources} />);
    const header = screen.getByRole("button", { name: /Shared sources \(2\)/ });
    expect(header.props.accessibilityState.expanded).toBe(false);
    expect(screen.queryByText("Boston Parks")).toBeNull();
  });
  it("expands and collapses", async () => {
    await render(<SharedSourcesAccordion sources={sources} />);
    const header = screen.getByRole("button", { name: /Shared sources \(2\)/ });
    await fireEvent.press(header);
    expect(screen.getByRole("button", { name: /Shared sources \(2\)/ }).props.accessibilityState.expanded).toBe(true);
    expect(screen.getByText("Boston Parks")).toBeTruthy();
    expect(screen.getByText("Example Courts")).toBeTruthy();
    expect(screen.getByText("boston.gov")).toBeTruthy();
    expect(screen.getByText("example.org")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: /Shared sources \(2\)/ }));
    expect(screen.queryByText("Boston Parks")).toBeNull();
  });
  it("handles zero sources", async () => {
    await render(<SharedSourcesAccordion sources={[]} />);
    await fireEvent.press(screen.getByText("Shared sources (0)"));
    expect(screen.getByText("No shared sources yet.")).toBeTruthy();
  });
});
