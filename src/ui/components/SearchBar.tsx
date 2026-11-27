import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { MAX_SENTENCE_LENGTH } from "@/domain/redact";

import { colors, minTouch, radius, shadow, space, type } from "../tokens";
import { Icon } from "./Icon";

type Props = {
  value: string;
  onChangeText: (t: string) => void;
  onSubmit: () => void;
  onClear: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  loading?: boolean;
  voiceState?: "idle" | "recording" | "transcribing" | "error";
  voiceError?: string | null;
  onMicPress?: () => void;
};

/** "Ask: lit court open after 8 pm…" with the magic-wand submit button. */
export function SearchBar({
  value,
  onChangeText,
  onSubmit,
  onClear,
  onFocus,
  onBlur,
  loading = false,
  voiceState = "idle",
  voiceError = null,
  onMicPress,
}: Props) {
  const [focused, setFocused] = useState(false);
  const showHint =
    focused && value.length === 0 && !!onMicPress && voiceState === "idle";
  const showMic = !!onMicPress && value.length === 0 && !loading;
  const recording = voiceState === "recording";
  const transcribing = voiceState === "transcribing";
  return (
    <View>
      <View style={styles.bar}>
        <Icon name="magnify" size={22} color={colors.inkMuted} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          onSubmitEditing={onSubmit}
          onFocus={() => {
            setFocused(true);
            onFocus?.();
          }}
          onBlur={() => {
            setFocused(false);
            onBlur?.();
          }}
          placeholder="Ask: lit court open after 8 pm…"
          placeholderTextColor={colors.inkMuted}
          returnKeyType="search"
          maxLength={MAX_SENTENCE_LENGTH}
          autoCorrect={false}
          style={styles.input}
          accessibilityLabel="Search Venues"
          accessibilityHint="Describe where and how you want to play, then search"
        />
        {value.length > 0 && !loading ? (
          <Pressable
            onPress={onClear}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            style={styles.clear}
            hitSlop={6}
          >
            <Icon name="close-circle" size={20} color={colors.unverified} />
          </Pressable>
        ) : null}
        {showMic ? (
          <Pressable
            onPress={onMicPress}
            disabled={transcribing}
            accessibilityRole="button"
            accessibilityLabel={
              recording ? "Stop and search" : "Speak your search"
            }
            accessibilityState={{ busy: transcribing, disabled: transcribing }}
            style={styles.wand}
          >
            {transcribing ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Icon
                name={recording ? "stop" : "microphone"}
                size={18}
                color={colors.white}
              />
            )}
          </Pressable>
        ) : (
          <Pressable
            onPress={onSubmit}
            disabled={loading || value.trim().length === 0}
            accessibilityRole="button"
            accessibilityLabel="Search"
            accessibilityState={{
              busy: loading,
              disabled: loading || value.trim().length === 0,
            }}
            style={styles.wand}
          >
            {loading ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Icon name="magic-staff" size={18} color={colors.white} />
            )}
          </Pressable>
        )}
      </View>
      {showMic && recording ? (
        <View style={styles.hint}>
          <Icon name="microphone" size={14} color={colors.inkMuted} />
          <Text style={styles.hintText}>Listening…</Text>
        </View>
      ) : null}
      {showMic && transcribing ? (
        <View style={styles.hint}>
          <Icon name="text-recognition" size={14} color={colors.inkMuted} />
          <Text style={styles.hintText}>Transcribing…</Text>
        </View>
      ) : null}
      {showMic && voiceState === "error" && voiceError ? (
        <View style={styles.hint}>
          <Icon name="alert-circle-outline" size={14} color={colors.inkMuted} />
          <Text style={styles.hintText}>{voiceError}</Text>
        </View>
      ) : null}
      {showHint ? (
        <View style={styles.hint}>
          <Icon name="microphone" size={14} color={colors.inkMuted} />
          <Text style={styles.hintText}>Tap the mic to speak</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    marginHorizontal: space.lg,
    minHeight: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: space.lg,
    paddingRight: 4,
    gap: space.sm,
    ...shadow.card,
  },
  hint: {
    marginHorizontal: space.lg,
    marginTop: space.xs,
    paddingLeft: space.lg,
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
  },
  hintText: { ...type.caption, color: colors.inkMuted, flexShrink: 1 },
  input: {
    ...type.body,
    color: colors.ink,
    flex: 1,
    paddingVertical: space.sm,
  },
  clear: {
    width: 32,
    height: minTouch,
    alignItems: "center",
    justifyContent: "center",
  },
  wand: {
    width: minTouch,
    height: minTouch,
    borderRadius: minTouch / 2,
    backgroundColor: colors.navy700,
    alignItems: "center",
    justifyContent: "center",
  },
});
