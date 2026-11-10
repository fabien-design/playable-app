import { StyleSheet, Text, View } from "react-native";

import { colors, radius, space, type } from "../tokens";

export type PillVariant = "info" | "open" | "level" | "beginner";

const look: Record<PillVariant, { bg: string; fg: string }> = {
  info: { bg: colors.navy100, fg: colors.navy700 },
  open: { bg: colors.yesBg, fg: colors.yesText },
  level: { bg: colors.partialBg, fg: colors.partialText },
  beginner: { bg: colors.yesBg, fg: colors.yesText },
};

type Props = { label: string; variant?: PillVariant };

/** Small static tag: "Basketball", "Free", "Open · till 10 PM", "Level 2", "Beginners welcome". */
export function Pill({ label, variant = "info" }: Props) {
  const c = look[variant];
  return (
    <View style={[styles.base, { backgroundColor: c.bg }]}>
      <Text style={[styles.label, { color: c.fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs, alignSelf: "flex-start" },
  label: { ...type.small, fontWeight: "600" },
});
