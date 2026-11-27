import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import { EMPTY_ADVANCED_FILTERS, type AdvancedFilters } from "../../../domain/advancedFilters";
import { composeResults } from "../../../domain/sponsored";
import { AdvancedFilterSheet } from "../AdvancedFilterSheet";
import { FeaturedTag } from "../FeaturedTag";
import { ResultsList } from "../ResultsList";
import { SponsoredCard } from "../SponsoredCard";

describe("FeaturedTag", () => {
  it("shows the visible text Featured", async () => {
    await render(<FeaturedTag />);
    expect(screen.getByText("Featured")).toBeTruthy();
  });

  it("has the accessibility label Featured", async () => {
    await render(<FeaturedTag />);
    expect(screen.getByLabelText("Featured")).toBeTruthy();
  });
});

describe("SponsoredCard", () => {
  const card = <SponsoredCard title="Court shoes" body="Grip for every court" sponsorName="Acme (example)" />;

  it("shows the visible text Sponsored", async () => {
    await render(card);
    expect(screen.getByText("Sponsored")).toBeTruthy();
  });

  it("shows the title", async () => {
    await render(card);
    expect(screen.getByText("Court shoes")).toBeTruthy();
  });

  it("shows the body", async () => {
    await render(card);
    expect(screen.getByText("Grip for every court")).toBeTruthy();
  });

  it("shows the sponsor name prefixed by", async () => {
    await render(card);
    expect(screen.getByText("by Acme (example)")).toBeTruthy();
  });

  it("has the full accessibility label", async () => {
    await render(card);
    expect(screen.getByLabelText("Sponsored: Court shoes, by Acme (example)")).toBeTruthy();
  });
});

describe("ResultsList", () => {
  const ranked = [1, 2, 3, 4, 5].map((n) => ({ id: `v${n}`, name: `Venue ${n}` }));
  const ad = { title: "Ad title" };
  type V = (typeof ranked)[number];

  const list = (isPremium: boolean) => (
    <ResultsList
      items={composeResults(ranked, ranked[3], ad, isPremium)}
      renderResult={(item: V, rank: number) => <Text>{`result ${rank} ${item.name}`}</Text>}
      renderFeatured={(item: V) => <Text>{`featured ${item.name}`}</Text>}
      renderAd={(c: typeof ad) => <Text>{`ad ${c.title}`}</Text>}
    />
  );

  const order = () =>
    screen
      .getAllByText(/^(result|featured|ad|Featured)/)
      .map((n) => n.props.children as string);

  it("renders in exactly the composeResults order", async () => {
    await render(list(false));
    expect(order()).toEqual([
      "Featured",
      "featured Venue 4",
      "result 1 Venue 1",
      "result 2 Venue 2",
      "result 3 Venue 3",
      "ad Ad title",
      "result 4 Venue 4",
      "result 5 Venue 5",
    ]);
  });

  it("shows a Featured tag with the featured item", async () => {
    await render(list(false));
    expect(screen.getAllByText("Featured").length).toBe(1);
  });

  it("also renders the featured Venue at its own rank", async () => {
    await render(list(false));
    expect(screen.getByText("result 4 Venue 4")).toBeTruthy();
  });

  it("renders no ad when premium", async () => {
    await render(list(true));
    expect(screen.queryByText("ad Ad title")).toBeNull();
  });
});

describe("AdvancedFilterSheet", () => {
  const setup = (filters: AdvancedFilters, isPremium: boolean) => {
    const onChange = jest.fn();
    const onLockedPress = jest.fn();
    return {
      onChange,
      onLockedPress,
      ui: (
        <AdvancedFilterSheet
          filters={filters}
          onChange={onChange}
          isPremium={isPremium}
          onLockedPress={onLockedPress}
        />
      ),
    };
  };
  const LOCK = "Advanced filters: Premium feature. Opens Premium.";

  it("header shows Filters (0) for empty filters", async () => {
    await render(setup(EMPTY_ADVANCED_FILTERS, true).ui);
    expect(screen.getByText("Filters (0)")).toBeTruthy();
  });

  it("header shows Filters (2) with two active", async () => {
    await render(setup({ ...EMPTY_ADVANCED_FILTERS, verifiedOnly: true, lit: true }, true).ui);
    expect(screen.getByText("Filters (2)")).toBeTruthy();
  });

  it("free: shows the Advanced filters PremiumLock", async () => {
    await render(setup(EMPTY_ADVANCED_FILTERS, false).ui);
    expect(screen.getByLabelText(LOCK)).toBeTruthy();
  });

  it("free: pressing Verified only calls onLockedPress", async () => {
    const s = setup(EMPTY_ADVANCED_FILTERS, false);
    await render(s.ui);
    fireEvent.press(screen.getByLabelText("Verified only"));
    expect(s.onLockedPress).toHaveBeenCalled();
  });

  it("free: pressing Verified only never calls onChange", async () => {
    const s = setup(EMPTY_ADVANCED_FILTERS, false);
    await render(s.ui);
    fireEvent.press(screen.getByLabelText("Verified only"));
    expect(s.onChange).not.toHaveBeenCalled();
  });

  it("premium: no PremiumLock", async () => {
    await render(setup(EMPTY_ADVANCED_FILTERS, true).ui);
    expect(screen.queryByLabelText(LOCK)).toBeNull();
  });

  it("premium: toggling Verified only sets verifiedOnly true", async () => {
    const s = setup(EMPTY_ADVANCED_FILTERS, true);
    await render(s.ui);
    fireEvent.press(screen.getByLabelText("Verified only"));
    expect(s.onChange).toHaveBeenCalledWith({ ...EMPTY_ADVANCED_FILTERS, verifiedOnly: true });
  });

  it.each(["Lighting", "Indoor", "Open now"])("has a %s switch with an accessibility label", async (label) => {
    await render(setup(EMPTY_ADVANCED_FILTERS, true).ui);
    expect(screen.getByLabelText(label)).toBeTruthy();
  });

  it("premium: Open now sets openAt to a Date", async () => {
    const s = setup(EMPTY_ADVANCED_FILTERS, true);
    await render(s.ui);
    fireEvent.press(screen.getByLabelText("Open now"));
    expect(s.onChange.mock.calls[0]?.[0]?.openAt instanceof Date).toBe(true);
  });
});
