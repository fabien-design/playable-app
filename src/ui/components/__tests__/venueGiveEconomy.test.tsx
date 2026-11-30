import { fireEvent, render, screen } from "@testing-library/react-native";

import { SPONSOR_FUNDS_MESSAGE } from "../../../domain/donation";
import { AffiliateCard } from "../AffiliateCard";
import { BookingHelp } from "../BookingHelp";
import { SponsorFunds } from "../SponsorFunds";

const LOCK_LABEL = "Booking help: Premium feature. Opens Premium.";

describe("BookingHelp", () => {
  it("renders nothing for a public Venue", async () => {
    await render(<BookingHelp accessType="public" isPremium onLockedPress={() => {}} />);
    expect(screen.queryByText("Booking help")).toBeNull();
  });

  it("renders nothing for a members Venue", async () => {
    await render(<BookingHelp accessType="members" isPremium onLockedPress={() => {}} />);
    expect(screen.queryByText("Booking help")).toBeNull();
  });

  it("shows the header for booking + Premium", async () => {
    await render(<BookingHelp accessType="booking" isPremium onLockedPress={() => {}} />);
    expect(screen.queryByText("Booking help")).not.toBeNull();
  });

  it("shows at least 3 checklist items for booking + Premium", async () => {
    await render(<BookingHelp accessType="booking" isPremium onLockedPress={() => {}} />);
    const texts = screen.root ? JSON.stringify(screen.toJSON()).match(/"children":\["[^"]+"\]/g) ?? [] : [];
    expect(texts.length - 1 >= 3).toBe(true);
  });

  it("shows no PremiumLock for booking + Premium", async () => {
    await render(<BookingHelp accessType="booking" isPremium onLockedPress={() => {}} />);
    expect(screen.queryByLabelText(LOCK_LABEL)).toBeNull();
  });

  it("shows the PremiumLock for booking + free", async () => {
    await render(<BookingHelp accessType="booking" isPremium={false} onLockedPress={() => {}} />);
    expect(screen.queryByLabelText(LOCK_LABEL)).not.toBeNull();
  });

  it("calls onLockedPress when the lock is pressed", async () => {
    const onLockedPress = jest.fn();
    await render(<BookingHelp accessType="booking" isPremium={false} onLockedPress={onLockedPress} />);
    fireEvent.press(screen.getByLabelText(LOCK_LABEL));
    expect(onLockedPress).toHaveBeenCalledTimes(1);
  });

  it("does not show the checklist for booking + free", async () => {
    const premium = await render(<BookingHelp accessType="booking" isPremium onLockedPress={() => {}} />);
    const collected: string[] = [];
    const walk = (node: unknown): void => {
      if (typeof node === "string") {
        collected.push(node);
      } else if (Array.isArray(node)) {
        node.forEach(walk);
      } else if (node && typeof node === "object" && "children" in node) {
        walk((node as { children: unknown }).children);
      }
    };
    walk(premium.toJSON());
    const checklistTexts = collected.filter((t) => t.trim() !== "" && t !== "Booking help");
    expect(checklistTexts.length).toBeGreaterThanOrEqual(3);
    await premium.rerender(<BookingHelp accessType="booking" isPremium={false} onLockedPress={() => {}} />);
    expect(premium.queryByLabelText(LOCK_LABEL)).not.toBeNull();
    for (const text of checklistTexts) {
      expect(premium.queryByText(text)).toBeNull();
    }
  });
});

describe("AffiliateCard", () => {
  const offer = { sportLabel: "Tennis", shop: "Demo Gear Shop", title: "Court shoes", body: "Grip for hard courts." };

  it("renders nothing for a null offer", async () => {
    await render(<AffiliateCard offer={null} onPress={() => {}} />);
    expect(screen.toJSON()).toBeNull();
  });

  it("shows the Gear header with the sport label", async () => {
    await render(<AffiliateCard offer={offer} onPress={() => {}} />);
    expect(screen.queryByText("Gear for Tennis")).not.toBeNull();
  });

  it("shows the offer title", async () => {
    await render(<AffiliateCard offer={offer} onPress={() => {}} />);
    expect(screen.queryByText("Court shoes")).not.toBeNull();
  });

  it("shows the shop", async () => {
    await render(<AffiliateCard offer={offer} onPress={() => {}} />);
    expect(screen.queryByText("Demo Gear Shop")).not.toBeNull();
  });

  it("shows the affiliate disclosure line", async () => {
    await render(<AffiliateCard offer={offer} onPress={() => {}} />);
    expect(screen.queryByText("Affiliate link: Sport Near Me may earn a commission")).not.toBeNull();
  });

  it("calls onPress when pressed", async () => {
    const onPress = jest.fn();
    await render(<AffiliateCard offer={offer} onPress={onPress} />);
    fireEvent.press(screen.getByRole("button"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe("SponsorFunds", () => {
  const sponsors = [
    { name: "Demo Sponsor A", remainingUsd: 495 },
    { name: "Demo Sponsor B", remainingUsd: 120 },
  ];

  it("shows the header", async () => {
    await render(<SponsorFunds sponsors={sponsors} paused={false} />);
    expect(screen.queryByText("Donations are funded by")).not.toBeNull();
  });

  it("shows each Sponsor name", async () => {
    await render(<SponsorFunds sponsors={sponsors} paused={false} />);
    expect(screen.queryByText("Demo Sponsor A") !== null && screen.queryByText("Demo Sponsor B") !== null).toBe(true);
  });

  it("shows the remaining amount of the first Sponsor", async () => {
    await render(<SponsorFunds sponsors={sponsors} paused={false} />);
    expect(screen.queryByText("$495 left (demo)")).not.toBeNull();
  });

  it("shows the remaining amount of the second Sponsor", async () => {
    await render(<SponsorFunds sponsors={sponsors} paused={false} />);
    expect(screen.queryByText("$120 left (demo)")).not.toBeNull();
  });

  it("shows the paused message when paused", async () => {
    await render(<SponsorFunds sponsors={sponsors} paused />);
    expect(screen.queryByText(SPONSOR_FUNDS_MESSAGE)).not.toBeNull();
  });

  it("hides the paused message when not paused", async () => {
    await render(<SponsorFunds sponsors={sponsors} paused={false} />);
    expect(screen.queryByText(SPONSOR_FUNDS_MESSAGE)).toBeNull();
  });
});
