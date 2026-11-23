import * as Speech from "expo-speech";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";

import { colors, minTouch, radius, space, type } from "../tokens";
import { Icon } from "./Icon";

export function ReadAloudButton({ text }: { text: string }) {
  const [speaking, setSpeaking] = useState(false);
  const speakingRef = useRef(false);

  const setState = (value: boolean) => {
    speakingRef.current = value;
    setSpeaking(value);
  };

  useEffect(() => {
    return () => {
      if (speakingRef.current) Speech.stop();
    };
  }, []);

  const onPress = () => {
    if (speakingRef.current) {
      Speech.stop();
      setState(false);
      return;
    }
    setState(true);
    Speech.speak(text, {
      language: "en-US",
      onDone: () => setState(false),
      onStopped: () => setState(false),
      onError: () => setState(false),
    });
  };

  const label = speaking ? "Stop reading" : "Read aloud";
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.base}>
      <Icon name={speaking ? "stop" : "volume-high"} size={18} color={colors.navy700} />
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: minTouch,
    minWidth: minTouch,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs + 2,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  label: { ...type.small, fontWeight: "600", color: colors.ink },
});
