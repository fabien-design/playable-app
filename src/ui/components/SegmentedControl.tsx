import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, minTouch, radius, shadow, space, type } from "../tokens";

type Props<T extends string> = {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

/** "Today · This week · Adaptive": white selected segment on a light track. */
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
            style={[styles.segment, selected && styles.selected]}
          >
            <Text style={[styles.label, { color: selected ? colors.ink : colors.inkMuted }]}>{o.label}</Text>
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
    borderRadius: radius.sm + 2,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.sm,
  },
  selected: { backgroundColor: colors.surface, ...shadow.card },
  label: { ...type.small, fontWeight: "600", textAlign: "center" },
});
