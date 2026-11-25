import { act, renderHook } from "@testing-library/react-native";
import { requestRecordingPermissionsAsync, setAudioModeAsync } from "expo-audio";

import { BACKUP_VOICE_SENTENCE } from "../../ai/backup";
import { transcribeAudio } from "../../ai/transcribe";
import { useVoiceSearch } from "../voice";

const mockRecorder = {
  prepareToRecordAsync: jest.fn(async () => {}),
  record: jest.fn(),
  stop: jest.fn(async () => {}),
  uri: "file:///tmp/rec.m4a",
};
const mockBase64 = jest.fn(async () => "QUJD");
const mockDelete = jest.fn();
const mockFileUris: string[] = [];

jest.mock("expo-audio", () => ({
  useAudioRecorder: jest.fn(() => mockRecorder),
  RecordingPresets: { HIGH_QUALITY: {} },
  requestRecordingPermissionsAsync: jest.fn(async () => ({ granted: true })),
  setAudioModeAsync: jest.fn(async () => {}),
}));

jest.mock("expo-file-system", () => ({
  File: class {
    constructor(uri: string) {
      mockFileUris.push(uri);
    }
    base64 = mockBase64;
    delete = mockDelete;
  },
}));

jest.mock("../../ai/transcribe", () => ({
  transcribeAudio: jest.fn(async () => "lit court near me"),
}));

const mockTranscribe = transcribeAudio as jest.Mock;
const mockPermission = requestRecordingPermissionsAsync as jest.Mock;
const mockSetMode = setAudioModeAsync as jest.Mock;


beforeEach(() => {
  mockRecorder.prepareToRecordAsync.mockClear();
  mockRecorder.record.mockClear();
  mockRecorder.stop.mockClear();
  mockBase64.mockClear();
  mockDelete.mockClear();
  mockFileUris.length = 0;
  mockTranscribe.mockReset();
  mockTranscribe.mockImplementation(async () => "lit court near me");
  mockPermission.mockReset();
  mockPermission.mockImplementation(async () => ({ granted: true }));
  mockSetMode.mockClear();
});

async function started() {
  const hook = await renderHook(() => useVoiceSearch());
  await act(async () => {
    await hook.result.current.start();
  });
  return hook;
}

describe("useVoiceSearch", () => {
  it("starts idle with no error", async () => {
    const { result } = await renderHook(() => useVoiceSearch());
    expect(result.current.state === "idle").toBe(true);
    expect(result.current.error === null).toBe(true);
  });

  it("start asks for microphone permission", async () => {
    await started();
    expect(mockPermission).toHaveBeenCalledTimes(1);
  });

  it("start sets an audio mode allowing recording", async () => {
    await started();
    expect(mockSetMode).toHaveBeenCalledWith(expect.objectContaining({ allowsRecording: true }));
  });

  it("start prepares then records", async () => {
    await started();
    expect(mockRecorder.prepareToRecordAsync).toHaveBeenCalledTimes(1);
    expect(mockRecorder.record).toHaveBeenCalledTimes(1);
  });

  it("start moves state to recording", async () => {
    const { result } = await started();
    expect(result.current.state === "recording").toBe(true);
  });

  it("denied permission sets the error state", async () => {
    mockPermission.mockImplementation(async () => ({ granted: false }));
    const { result } = await started();
    expect(result.current.state === "error").toBe(true);
  });

  it("denied permission sets the permission message", async () => {
    mockPermission.mockImplementation(async () => ({ granted: false }));
    const { result } = await started();
    expect(result.current.error === "Microphone permission is needed to speak your search.").toBe(true);
  });

  it("denied permission does not record", async () => {
    mockPermission.mockImplementation(async () => ({ granted: false }));
    await started();
    expect(mockRecorder.record).not.toHaveBeenCalled();
  });

  it("denied permission sends nothing", async () => {
    mockPermission.mockImplementation(async () => ({ granted: false }));
    await started();
    expect(mockTranscribe).not.toHaveBeenCalled();
  });

  it("stop stops the recorder", async () => {
    const { result } = await started();
    await act(async () => {
      await result.current.stop();
    });
    expect(mockRecorder.stop).toHaveBeenCalledTimes(1);
  });

  it("stop passes through the transcribing state", async () => {
    const { result } = await started();
    let release: (v: string | null) => void = () => {};
    mockTranscribe.mockImplementation(
      () => new Promise<string | null>((resolve) => (release = resolve)),
    );
    let pending: Promise<string | null> = Promise.resolve(null);
    await act(async () => {
      pending = result.current.stop();
    });
    expect(result.current.state === "transcribing").toBe(true);
    await act(async () => {
      release("x");
      await pending;
    });
  });

  it("stop reads the file at the recorder uri", async () => {
    const { result } = await started();
    await act(async () => {
      await result.current.stop();
    });
    expect(mockFileUris).toContain("file:///tmp/rec.m4a");
  });

  it("stop transcribes the base64 with audio/m4a", async () => {
    const { result } = await started();
    await act(async () => {
      await result.current.stop();
    });
    expect(mockTranscribe).toHaveBeenCalledWith("QUJD", "audio/m4a");
  });

  it("stop deletes the recording file", async () => {
    const { result } = await started();
    await act(async () => {
      await result.current.stop();
    });
    expect(mockDelete).toHaveBeenCalledTimes(1);
  });

  it("stop returns the sentence", async () => {
    const { result } = await started();
    let sentence: string | null = null;
    await act(async () => {
      sentence = await result.current.stop();
    });
    expect(sentence === "lit court near me").toBe(true);
  });

  it("stop returns state to idle on success", async () => {
    const { result } = await started();
    await act(async () => {
      await result.current.stop();
    });
    expect(result.current.state === "idle").toBe(true);
  });

  it("null transcription returns the backup sentence (ADR-0024)", async () => {
    mockTranscribe.mockImplementation(async () => null);
    const { result } = await started();
    let sentence: string | null = "x";
    await act(async () => {
      sentence = await result.current.stop();
    });
    expect(sentence).toBe(BACKUP_VOICE_SENTENCE);
  });

  it("null transcription goes back to idle with no error (ADR-0024)", async () => {
    mockTranscribe.mockImplementation(async () => null);
    const { result } = await started();
    await act(async () => {
      await result.current.stop();
    });
    expect(result.current.state === "idle" && result.current.error === null).toBe(true);
  });

  it("null transcription still deletes the file", async () => {
    mockTranscribe.mockImplementation(async () => null);
    const { result } = await started();
    await act(async () => {
      await result.current.stop();
    });
    expect(mockDelete).toHaveBeenCalledTimes(1);
  });

  it("throwing transcription returns the backup sentence (ADR-0024)", async () => {
    mockTranscribe.mockImplementation(async () => {
      throw new Error("network");
    });
    const { result } = await started();
    let sentence: string | null = "x";
    await act(async () => {
      sentence = await result.current.stop();
    });
    expect(sentence).toBe(BACKUP_VOICE_SENTENCE);
  });

  it("throwing transcription goes back to idle with no error (ADR-0024)", async () => {
    mockTranscribe.mockImplementation(async () => {
      throw new Error("network");
    });
    const { result } = await started();
    await act(async () => {
      await result.current.stop();
    });
    expect(result.current.state === "idle" && result.current.error === null).toBe(true);
  });

  it("throwing transcription still deletes the file", async () => {
    mockTranscribe.mockImplementation(async () => {
      throw new Error("network");
    });
    const { result } = await started();
    await act(async () => {
      await result.current.stop();
    });
    expect(mockDelete).toHaveBeenCalledTimes(1);
  });

  it("stop when not recording returns null", async () => {
    const { result } = await renderHook(() => useVoiceSearch());
    let sentence: string | null = "x";
    await act(async () => {
      sentence = await result.current.stop();
    });
    expect(sentence === null).toBe(true);
  });

  it("stop when not recording calls nothing", async () => {
    const { result } = await renderHook(() => useVoiceSearch());
    await act(async () => {
      await result.current.stop();
    });
    expect(
      mockRecorder.stop.mock.calls.length + mockTranscribe.mock.calls.length + mockDelete.mock.calls.length,
    ).toBe(0);
  });
});
