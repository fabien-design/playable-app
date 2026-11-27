import { fireEvent, render, screen } from "@testing-library/react-native";

import { SearchBar } from "../SearchBar";

const HINT = "Tap the mic to speak";
const ERROR_TEXT = "Couldn't hear that. Try again or type your search.";

type Extra = {
  onFocus?: () => void;
  onBlur?: () => void;
  onSubmit?: () => void;
  onMicPress?: () => void;
  voiceState?: "idle" | "recording" | "transcribing" | "error";
  voiceError?: string | null;
  loading?: boolean;
};

function bar(value: string, extra: Extra = {}) {
  return <SearchBar value={value} onChangeText={jest.fn()} onSubmit={jest.fn()} onClear={jest.fn()} {...extra} />;
}

describe("SearchBar mic hint", () => {
  it("does not show the hint before focus", async () => {
    await render(bar("", { onMicPress: jest.fn() }));
    expect(screen.queryByText(HINT) === null).toBe(true);
  });

  it("shows the hint as text when focused and empty", async () => {
    await render(bar("", { onMicPress: jest.fn() }));
    await fireEvent(screen.getByLabelText("Search Venues"), "focus");
    expect(screen.queryByText(HINT) !== null).toBe(true);
  });

  it("does not show the hint without onMicPress", async () => {
    await render(bar(""));
    await fireEvent(screen.getByLabelText("Search Venues"), "focus");
    expect(screen.queryByText(HINT) === null).toBe(true);
  });

  it("hides the hint when focused but value is non-empty", async () => {
    const { rerender } = await render(bar("", { onMicPress: jest.fn() }));
    await fireEvent(screen.getByLabelText("Search Venues"), "focus");
    await rerender(bar("lit court", { onMicPress: jest.fn() }));
    expect(screen.queryByText(HINT) === null).toBe(true);
  });

  it("hides the hint again after blur", async () => {
    await render(bar("", { onMicPress: jest.fn() }));
    const input = screen.getByLabelText("Search Venues");
    await fireEvent(input, "focus");
    await fireEvent(input, "blur");
    expect(screen.queryByText(HINT) === null).toBe(true);
  });

  it("still calls the onFocus prop on focus", async () => {
    const onFocus = jest.fn();
    await render(bar("", { onFocus }));
    await fireEvent(screen.getByLabelText("Search Venues"), "focus");
    expect(onFocus).toHaveBeenCalledTimes(1);
  });

  it("still calls the onBlur prop on blur", async () => {
    const onBlur = jest.fn();
    await render(bar("", { onBlur }));
    await fireEvent(screen.getByLabelText("Search Venues"), "blur");
    expect(onBlur).toHaveBeenCalledTimes(1);
  });
});

describe("SearchBar mic button", () => {
  it("shows Speak your search when empty with onMicPress and idle", async () => {
    await render(bar("", { onMicPress: jest.fn(), voiceState: "idle" }));
    expect(screen.queryByLabelText("Speak your search") !== null).toBe(true);
  });

  it("shows Speak your search when voiceState is undefined", async () => {
    await render(bar("", { onMicPress: jest.fn() }));
    expect(screen.queryByLabelText("Speak your search") !== null).toBe(true);
  });

  it("hides the Search button when the mic is shown", async () => {
    await render(bar("", { onMicPress: jest.fn(), voiceState: "idle" }));
    expect(screen.queryByLabelText("Search") === null).toBe(true);
  });

  it("calls onMicPress when Speak your search is pressed", async () => {
    const onMicPress = jest.fn();
    await render(bar("", { onMicPress }));
    await fireEvent.press(screen.getByLabelText("Speak your search"));
    expect(onMicPress).toHaveBeenCalledTimes(1);
  });

  it("shows the Search button when value is non-empty", async () => {
    await render(bar("lit court", { onMicPress: jest.fn() }));
    expect(screen.queryByLabelText("Search") !== null).toBe(true);
  });

  it("hides Speak your search when value is non-empty", async () => {
    await render(bar("lit court", { onMicPress: jest.fn() }));
    expect(screen.queryByLabelText("Speak your search") === null).toBe(true);
  });

  it("calls onSubmit when Search is pressed with a value", async () => {
    const onSubmit = jest.fn();
    await render(bar("lit court", { onMicPress: jest.fn(), onSubmit }));
    await fireEvent.press(screen.getByLabelText("Search"));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("shows the Search button when empty without onMicPress", async () => {
    await render(bar(""));
    expect(screen.queryByLabelText("Search") !== null).toBe(true);
  });

  it("does not show Speak your search without onMicPress", async () => {
    await render(bar(""));
    expect(screen.queryByLabelText("Speak your search") === null).toBe(true);
  });
});

describe("SearchBar voice states", () => {
  it("shows Stop and search while recording", async () => {
    await render(bar("", { onMicPress: jest.fn(), voiceState: "recording" }));
    expect(screen.queryByLabelText("Stop and search") !== null).toBe(true);
  });

  it("calls onMicPress when Stop and search is pressed", async () => {
    const onMicPress = jest.fn();
    await render(bar("", { onMicPress, voiceState: "recording" }));
    await fireEvent.press(screen.getByLabelText("Stop and search"));
    expect(onMicPress).toHaveBeenCalledTimes(1);
  });

  it("shows Listening… while recording", async () => {
    await render(bar("", { onMicPress: jest.fn(), voiceState: "recording" }));
    expect(screen.queryByText("Listening…") !== null).toBe(true);
  });

  it("shows Transcribing… while transcribing", async () => {
    await render(bar("", { onMicPress: jest.fn(), voiceState: "transcribing" }));
    expect(screen.queryByText("Transcribing…") !== null).toBe(true);
  });

  it("has no pressable Speak your search while transcribing", async () => {
    await render(bar("", { onMicPress: jest.fn(), voiceState: "transcribing" }));
    const el = screen.queryByLabelText("Speak your search");
    expect(el === null || el.props.accessibilityState?.disabled === true).toBe(true);
  });

  it("has no pressable Stop and search while transcribing", async () => {
    await render(bar("", { onMicPress: jest.fn(), voiceState: "transcribing" }));
    const el = screen.queryByLabelText("Stop and search");
    expect(el === null || el.props.accessibilityState?.disabled === true).toBe(true);
  });

  it("shows the error text in the error state", async () => {
    await render(bar("", { onMicPress: jest.fn(), voiceState: "error", voiceError: ERROR_TEXT }));
    expect(screen.queryByText(ERROR_TEXT) !== null).toBe(true);
  });

  it("shows Speak your search again in the error state", async () => {
    await render(bar("", { onMicPress: jest.fn(), voiceState: "error", voiceError: ERROR_TEXT }));
    expect(screen.queryByLabelText("Speak your search") !== null).toBe(true);
  });
});
