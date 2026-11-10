import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { confirmationText } from "@/domain/format";

import { colors, radius, space, type } from "../tokens";

export const CONFIDENCE_SEGMENTS = 5;
const STEP_MS = 350;

type Props = {
  /** Filled segments, 0..5. */
  segments: number;
  /** Days since the most recent Player Confirmation, or null if none. */
  lastConfirmedDaysAgo: number | null;
  /** Distinct Players who confirmed something recently. */
  playerCount: number;
  /** Fill up one segment at a time from this value (end of a Check-in). */
  fromSegments?: number;
};

const clamp = (n: number) => Math.max(0, Math.min(CONFIDENCE_SEGMENTS, Math.round(n)));

export function ConfidenceBar({ segments, lastConfirmedDaysAgo, playerCount, fromSegments }: Props) {
  const target = clamp(segments);
  const [shown, setShown] = useState(() => (fromSegments === undefined ? target : Math.min(clamp(fromSegments), target)));

  useEffect(() => {
    if (shown === target) return;
    const t = setTimeout(() => setShown((s) => (s < target ? s + 1 : target)), STEP_MS);
    return () => clearTimeout(t);
  }, [shown, target]);

  const text = confirmationText(lastConfirmedDaysAgo, playerCount);
  return (
    <View style={styles.base} accessible accessibilityLabel={`Confidence ${target} out of ${CONFIDENCE_SEGMENTS}. ${text}`}>
      <View style={styles.segments}>
        {Array.from({ length: CONFIDENCE_SEGMENTS }, (_, i) => (
          <View key={i} style={[styles.segment, { backgroundColor: i < shown ? colors.yes : colors.line }]} />
        ))}
      </View>
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    backgroundColor: colors.canvas,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  segments: { flexDirection: "row", gap: 4 },
  segment: { width: 18, height: 6, borderRadius: radius.pill },
  text: { ...type.small, fontWeight: "600", color: colors.ink, flexShrink: 1 },
});
