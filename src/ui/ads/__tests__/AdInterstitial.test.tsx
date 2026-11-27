import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { AD_CREATIVES } from "../../../domain/ads";
import { AdInterstitial, CLOSE_AFTER_S } from "../AdInterstitial";

describe("AdInterstitial", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("is labeled Ad and can only be closed after the countdown", async () => {
    const onClose = jest.fn();
    await render(<AdInterstitial ad={AD_CREATIVES[0]} onClose={onClose} onRemoveAds={() => {}} />);
    expect(screen.getByText("Ad")).toBeTruthy();
    expect(screen.queryByLabelText("Close the ad")).toBeNull();
    for (let i = 0; i < CLOSE_AFTER_S; i++) {
      await act(async () => {
        jest.advanceTimersByTime(1000);
      });
    }
    await fireEvent.press(screen.getByLabelText("Close the ad"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("offers Remove ads with Premium", async () => {
    const onRemove = jest.fn();
    await render(<AdInterstitial ad={AD_CREATIVES[1]} onClose={() => {}} onRemoveAds={onRemove} />);
    await fireEvent.press(screen.getByLabelText("Remove ads with Premium"));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });
});
