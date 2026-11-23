import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radius, space, type } from "../tokens";
import { Icon } from "./Icon";

export type ButtonVariant = "primary" | "secondary" | "muted";

type Props = {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  /** Optional MaterialCommunityIcons name shown left of the label (e.g. "navigation-variant" for Directions). */
  icon?: string;
  disabled?: boolean;
  /** Defaults to the label. */
  accessibilityLabel?: string;
  accessibilityHint?: string;
};

const look: Record<ButtonVariant, { bg: string; fg: string; border: string }> = {
  primary: { bg: colors.navy700, fg: colors.white, border: colors.navy700 },
  secondary: { bg: colors.surface, fg: colors.navy700, border: colors.navy700 },
  muted: { bg: colors.mutedButton, fg: colors.navy900, border: colors.mutedButton },
};

export function Button({ label, onPress, variant = "primary", icon, disabled, accessibilityLabel, accessibilityHint }: Props) {
  const c = look[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: c.bg, borderColor: c.border, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
      ]}
    >
      <View style={styles.row}>
        {icon ? <Icon name={icon} size={18} color={c.fg} /> : null}
        <Text style={[styles.label, { color: c.fg }]}>{label}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // minHeight, not height: the label can grow with Dynamic Type.
  base: {
    minHeight: 48,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    paddingHorizontal: space.xl,
    paddingVertical: space.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  row: { flexDirection: "row", alignItems: "center", gap: space.sm },
  label: { ...type.body, fontWeight: "600", textAlign: "center", flexShrink: 1 },
});
