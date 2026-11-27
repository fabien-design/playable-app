import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as Speech from "expo-speech";

import { ReadAloudButton } from "../ReadAloudButton";

jest.mock("expo-speech", () => ({ speak: jest.fn(), stop: jest.fn() }), { virtual: true });

const speak = Speech.speak as jest.Mock;
const stop = Speech.stop as jest.Mock;

const TEXT = "Ember Court. Wheelchair access: yes. Confirmed 2 days ago.";

async function startSpeaking() {
  await render(<ReadAloudButton text={TEXT} />);
  await fireEvent.press(screen.getByRole("button", { name: "Read aloud" }));
}

describe("ReadAloudButton", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("initially exposes a button named Read aloud", async () => {
    await render(<ReadAloudButton text={TEXT} />);
    expect(screen.getByRole("button", { name: "Read aloud" }) != null).toBe(true);
  });

  it("initially shows the visible text Read aloud", async () => {
    await render(<ReadAloudButton text={TEXT} />);
    expect(screen.getByText("Read aloud") != null).toBe(true);
  });

  it("does not speak before being pressed", async () => {
    await render(<ReadAloudButton text={TEXT} />);
    expect(speak).not.toHaveBeenCalled();
  });

  it("calls Speech.speak exactly once when pressed", async () => {
    await startSpeaking();
    expect(speak).toHaveBeenCalledTimes(1);
  });

  it("speaks the exact text prop", async () => {
    await startSpeaking();
    expect(speak.mock.calls[0][0] === TEXT).toBe(true);
  });

  it("speaks with language en-US", async () => {
    await startSpeaking();
    expect(speak.mock.calls[0][1]?.language === "en-US").toBe(true);
  });

  it("shows Stop reading as accessible name while speaking", async () => {
    await startSpeaking();
    expect(screen.getByRole("button", { name: "Stop reading" }) != null).toBe(true);
  });

  it("shows the visible text Stop reading while speaking", async () => {
    await startSpeaking();
    expect(screen.getByText("Stop reading") != null).toBe(true);
  });

  it("calls Speech.stop when Stop reading is pressed", async () => {
    await startSpeaking();
    await fireEvent.press(screen.getByRole("button", { name: "Stop reading" }));
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it("returns to Read aloud after Stop reading is pressed", async () => {
    await startSpeaking();
    await fireEvent.press(screen.getByRole("button", { name: "Stop reading" }));
    expect(screen.queryByRole("button", { name: "Read aloud" }) != null).toBe(true);
  });

  it("returns to Read aloud when onDone fires", async () => {
    await startSpeaking();
    await act(async () => {
      speak.mock.calls[0][1].onDone();
    });
    expect(screen.queryByRole("button", { name: "Read aloud" }) != null).toBe(true);
  });

  it("returns to Read aloud when onStopped fires", async () => {
    await startSpeaking();
    await act(async () => {
      speak.mock.calls[0][1].onStopped();
    });
    expect(screen.queryByRole("button", { name: "Read aloud" }) != null).toBe(true);
  });

  it("calls Speech.stop when unmounted while speaking", async () => {
    const { unmount } = await render(<ReadAloudButton text={TEXT} />);
    await fireEvent.press(screen.getByRole("button", { name: "Read aloud" }));
    stop.mockClear();
    await unmount();
    expect(stop).toHaveBeenCalled();
  });
});
