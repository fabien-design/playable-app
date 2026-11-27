// Voice search (ADR-0022): records the spoken sentence, sends it to Gemini only to transcribe,
// and always deletes the recording. Audio and keys are never logged or stored.
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from "expo-audio";
import { File } from "expo-file-system";
import { useCallback, useEffect, useRef, useState } from "react";

import { BACKUP_VOICE_SENTENCE, withBackup } from "../ai/backup";
import { transcribeAudio } from "../ai/transcribe";

export type VoiceState = "idle" | "recording" | "transcribing" | "error";

const PERMISSION_ERROR = "Microphone permission is needed to speak your search.";
const HEARD_ERROR = "Couldn't hear that. Try again or type your search.";

function mimeFor(uri: string): string {
  const ext = uri.split("?")[0].split(".").pop()?.toLowerCase();
  switch (ext) {
    case "caf":
      return "audio/x-caf";
    case "3gp":
      return "audio/3gpp";
    case "webm":
      return "audio/webm";
    default:
      return "audio/m4a";
  }
}

export function useVoiceSearch() {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [state, setState] = useState<VoiceState>("idle");
  const [error, setError] = useState<string | null>(null);
  const recording = useRef(false);
  const recorderRef = useRef(recorder);
  useEffect(() => {
    recorderRef.current = recorder;
  }, [recorder]);

  // Unmount while recording: discard everything, send nothing (ADR-0022).
  useEffect(() => {
    return () => {
      if (!recording.current) return;
      recording.current = false;
      const r = recorderRef.current;
      void (async () => {
        try {
          await r.stop();
        } catch {
          // best effort
        }
        try {
          const uri = r.uri;
          if (uri) new File(uri).delete();
        } catch {
          // already gone
        }
        try {
          await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
        } catch {
          // best effort
        }
      })();
    };
  }, []);

  const start = useCallback(async () => {
    let modeSet = false;
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        setError(PERMISSION_ERROR);
        setState("error");
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      modeSet = true;
      await recorder.prepareToRecordAsync();
      recorder.record();
      recording.current = true;
      setError(null);
      setState("recording");
    } catch {
      if (modeSet) {
        try {
          await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
        } catch {
          // best effort
        }
      }
      setError(HEARD_ERROR);
      setState("error");
    }
  }, [recorder]);

  const stop = useCallback(async (): Promise<string | null> => {
    if (!recording.current) return null;
    recording.current = false;
    let file: File | null = null;
    try {
      await recorder.stop();
      setState("transcribing");
      try {
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      } catch {
        // best effort: lets read-aloud playback work
      }
      const uri = recorder.uri;
      if (!uri) throw new Error("no recording");
      const f = new File(uri);
      file = f;
      // Demo: if Gemini can't transcribe, a backup sentence is used so the search still runs (ADR-0024).
      const sentence = await withBackup(
        "transcribe voice",
        async () => transcribeAudio(await f.base64(), mimeFor(uri)),
        BACKUP_VOICE_SENTENCE,
        (s) => !s.trim(),
      );
      setError(null);
      setState("idle");
      return sentence;
    } catch {
      if (!file) {
        try {
          const uri = recorder.uri;
          if (uri) file = new File(uri);
        } catch {
          // no uri
        }
      }
      setError(HEARD_ERROR);
      setState("error");
      return null;
    } finally {
      try {
        file?.delete();
      } catch {
        // already gone
      }
    }
  }, [recorder]);

  return { state, error, start, stop };
}
