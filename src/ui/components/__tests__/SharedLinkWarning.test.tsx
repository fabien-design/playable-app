import { render, screen } from "@testing-library/react-native";

import { SharedLinkWarning } from "../SharedLinkWarning";

const sources = [{ url: "https://www.boston.gov/parks", name: "Boston Parks" }];

describe("SharedLinkWarning", () => {
  it("renders nothing when there is no match", async () => {
    await render(<SharedLinkWarning url="https://other.com" sources={sources} />);
    expect(screen.toJSON()).toBeNull();
  });
  it("renders nothing for an empty url", async () => {
    await render(<SharedLinkWarning url="" sources={sources} />);
    expect(screen.toJSON()).toBeNull();
  });
  it("warns with the matched source name", async () => {
    await render(<SharedLinkWarning url="http://boston.gov/parks" sources={sources} />);
    expect(screen.getByText(/This link was already shared/)).toBeTruthy();
    expect(screen.getByText(/Boston Parks/)).toBeTruthy();
  });
  it("is announced to assistive tech", async () => {
    await render(<SharedLinkWarning url="http://boston.gov/parks" sources={sources} />);
    const node = screen.getByText(/This link was already shared/);
    let el: any = node;
    let ok = false;
    while (el) {
      if (el.props?.accessibilityLiveRegion === "polite" || el.props?.accessibilityRole === "alert") ok = true;
      el = el.parent;
    }
    expect(ok).toBe(true);
  });
});
