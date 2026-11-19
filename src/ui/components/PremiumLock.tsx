import { Pressable, StyleSheet, Text } from "react-native";

import { colors, radius, space, type } from "../tokens";
import { Icon } from "./Icon";

type Props = { label: string; onPress: () => void };

export function PremiumLock({ label, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: Premium feature. Opens Premium.`}
      style={({ pressed }) => [styles.base, { opacity: pressed ? 0.85 : 1 }]}
    >
      <Icon name="lock-outline" size={18} color={colors.navy700} />
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.badge}>Premium</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.navy700,
    backgroundColor: colors.surface,
  },
  label: { ...type.body, color: colors.ink },
  badge: { ...type.small, color: colors.navy700, fontWeight: "700" },
});
