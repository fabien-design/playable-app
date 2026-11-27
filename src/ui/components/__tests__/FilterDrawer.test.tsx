import React from "react";
import { Text } from "react-native";
import { render, fireEvent, act, screen } from "@testing-library/react-native";

import { FilterDrawer } from "../FilterDrawer";

const mockSheetProps = jest.fn();

jest.mock("@gorhom/bottom-sheet", () => {
  const R = require("react");
  const { View, Pressable } = require("react-native");
  const BottomSheet = (props: any) => {
    mockSheetProps(props);
    return props.index >= 0 ? R.createElement(View, null, props.children) : null;
  };
  return {
    __esModule: true,
    default: BottomSheet,
    BottomSheetView: (p: any) => R.createElement(View, null, p.children),
    BottomSheetScrollView: (p: any) => R.createElement(View, null, p.children),
    BottomSheetBackdrop: () => R.createElement(Pressable, null),
  };
});

const lastProps = () => {
  const calls = mockSheetProps.mock.calls;
  return calls[calls.length - 1][0];
};

describe("FilterDrawer", () => {
  beforeEach(() => mockSheetProps.mockClear());

  it("enables pan down to close", async () => {
    await render(
      <FilterDrawer open onClose={() => {}}>
        <Text>x</Text>
      </FilterDrawer>,
    );
    expect(lastProps().enablePanDownToClose === true).toBe(true);
  });

  it("uses index 0 when open", async () => {
    await render(
      <FilterDrawer open onClose={() => {}}>
        <Text>x</Text>
      </FilterDrawer>,
    );
    expect(lastProps().index === 0).toBe(true);
  });

  it("uses index -1 when closed", async () => {
    await render(
      <FilterDrawer open={false} onClose={() => {}}>
        <Text>x</Text>
      </FilterDrawer>,
    );
    expect(lastProps().index === -1).toBe(true);
  });

  it("switches index to -1 on rerender with open false", async () => {
    const { rerender } = await render(
      <FilterDrawer open onClose={() => {}}>
        <Text>x</Text>
      </FilterDrawer>,
    );
    await rerender(
      <FilterDrawer open={false} onClose={() => {}}>
        <Text>x</Text>
      </FilterDrawer>,
    );
    expect(lastProps().index === -1).toBe(true);
  });

  it("calls onClose when the sheet reports close", async () => {
    const onClose = jest.fn();
    await render(
      <FilterDrawer open onClose={onClose}>
        <Text>x</Text>
      </FilterDrawer>,
    );
    await act(async () => {
      lastProps().onClose();
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("renders children when open", async () => {
    await render(
      <FilterDrawer open onClose={() => {}}>
        <Text>child-content</Text>
      </FilterDrawer>,
    );
    expect(screen.queryByText("child-content") !== null).toBe(true);
  });

  it("shows a Done button when open", async () => {
    await render(
      <FilterDrawer open onClose={() => {}}>
        <Text>x</Text>
      </FilterDrawer>,
    );
    expect(screen.queryByRole("button", { name: "Done" }) !== null).toBe(true);
  });

  it("calls onClose when Done is pressed", async () => {
    const onClose = jest.fn();
    await render(
      <FilterDrawer open onClose={onClose}>
        <Text>x</Text>
      </FilterDrawer>,
    );
    await fireEvent.press(screen.getByRole("button", { name: "Done" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("provides a backdropComponent function", async () => {
    await render(
      <FilterDrawer open onClose={() => {}}>
        <Text>x</Text>
      </FilterDrawer>,
    );
    expect(typeof lastProps().backdropComponent === "function").toBe(true);
  });

  it("does not disable the drag handle", async () => {
    await render(
      <FilterDrawer open onClose={() => {}}>
        <Text>x</Text>
      </FilterDrawer>,
    );
    expect(lastProps().handleComponent !== null).toBe(true);
  });
});
