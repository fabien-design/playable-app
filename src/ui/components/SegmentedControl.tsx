import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, minTouch, radius, space, type } from "../tokens";

type Props<T extends string> = {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

/**
 * "Today · This week · Adaptive": white selected segment on a light track.
 * The label's layout never changes with selection (only its color): the white fill is a separate
 * layer behind it. Changing the segment's own style re-measured the label on Android and clipped
 * "This week" to "This".
 */
export function SegmentedControl<T extends string>({ options, value, onChange }: Props<T>) {
  return (
    <View style={styles.track} accessibilityRole="tablist">
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityLabel={o.label}
            accessibilityState={{ selected }}
            style={styles.segment}
          >
            <View style={[styles.fill, !selected && styles.fillHidden]} pointerEvents="none" />
            <Text
              style={[styles.label, { color: selected ? colors.ink : colors.inkMuted }]}
              numberOfLines={1}
              textBreakStrategy="simple"
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: "row", backgroundColor: colors.segmentTrack, borderRadius: radius.md, padding: 4 },
  segment: {
    flex: 1,
    minHeight: minTouch,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.sm,
  },
  fill: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.surface,
    borderRadius: radius.sm + 2,
    borderWidth: 1,
    borderColor: colors.line,
    // iOS-only soft shadow; no Android elevation (it re-creates the view and re-measures the label).
    shadowColor: colors.navy900,
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  fillHidden: { opacity: 0 },
  label: { ...type.small, fontWeight: "600", textAlign: "center" },
});
