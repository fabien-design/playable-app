import { fireEvent, render, screen } from "@testing-library/react-native";

import { PremiumScreenContent } from "../PremiumScreenContent";

const noop = () => {};

describe("PremiumScreenContent", () => {
  it("shows the price", async () => {
    await render(<PremiumScreenContent isPremium={false} onStart={noop} onEnd={noop} />);
    expect(screen.getAllByText(/\$34\.99\/year/).length > 0).toBe(true);
  });

  it("states that no payment is taken", async () => {
    await render(<PremiumScreenContent isPremium={false} onStart={noop} onEnd={noop} />);
    expect(screen.getByText(/Demo: no payment is taken/)).toBeTruthy();
  });

  it.each(["No ads", "Advanced filters", "Booking help", "Group tools", "Alerts (after the demo)"])(
    "lists the feature %s",
    async (feature) => {
      await render(<PremiumScreenContent isPremium={false} onStart={noop} onEnd={noop} />);
      expect(screen.getAllByText(feature).length > 0).toBe(true);
    },
  );

  it.each(["Check-in", "Correction", "Give"])("the Always free note mentions %s", async (word) => {
    await render(<PremiumScreenContent isPremium={false} onStart={noop} onEnd={noop} />);
    expect(screen.getByText(/Always free/)).toBeTruthy();
    expect(screen.getAllByText(new RegExp(word)).length > 0).toBe(true);
  });

  it("free: shows the Start button", async () => {
    await render(<PremiumScreenContent isPremium={false} onStart={noop} onEnd={noop} />);
    expect(screen.getByLabelText("Start Premium (demo)")).toBeTruthy();
  });

  it("free: pressing Start calls onStart once", async () => {
    const onStart = jest.fn();
    await render(<PremiumScreenContent isPremium={false} onStart={onStart} onEnd={noop} />);
    fireEvent.press(screen.getByLabelText("Start Premium (demo)"));
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it("free: no End button", async () => {
    await render(<PremiumScreenContent isPremium={false} onStart={noop} onEnd={noop} />);
    expect(screen.queryByLabelText("End Premium (demo)")).toBeNull();
  });

  it("premium: shows You have Premium (demo)", async () => {
    await render(<PremiumScreenContent isPremium onStart={noop} onEnd={noop} />);
    expect(screen.getByText("You have Premium (demo)")).toBeTruthy();
  });

  it("premium: pressing End calls onEnd once", async () => {
    const onEnd = jest.fn();
    await render(<PremiumScreenContent isPremium onStart={noop} onEnd={onEnd} />);
    fireEvent.press(screen.getByLabelText("End Premium (demo)"));
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("premium: no Start button", async () => {
    await render(<PremiumScreenContent isPremium onStart={noop} onEnd={noop} />);
    expect(screen.queryByLabelText("Start Premium (demo)")).toBeNull();
  });
});
