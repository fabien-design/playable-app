import { Pressable, StyleSheet, Text } from "react-native";

import { colors, minTouch, radius, shadow, space, type } from "../tokens";
import { Icon } from "./Icon";

type Props = {
  label: string;
  selected?: boolean;
  /** Leading MaterialCommunityIcons name (sport, wheelchair, bulb, clock). */
  icon?: string;
  /** Icon color when off; defaults to navy. */
  iconColor?: string;
  onPress?: () => void;
  accessibilityLabel?: string;
};

const HEIGHT = 36;
const SLOP = Math.ceil((minTouch - HEIGHT) / 2);

export function Chip({ label, selected = false, icon, iconColor, onPress, accessibilityLabel }: Props) {
  const fg = selected ? colors.white : colors.ink;
  return (
    <Pressable
      onPress={onPress}
      // Visual height 36 pt (DESIGN.md), touch area extended to 44 pt.
      hitSlop={{ top: SLOP, bottom: SLOP }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected }}
      style={[styles.base, selected ? styles.on : styles.off]}
    >
      {icon ? <Icon name={icon} size={16} color={selected ? colors.white : (iconColor ?? colors.navy700)} /> : null}
      <Text style={[styles.label, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: HEIGHT,
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs + 2,
  },
  off: { backgroundColor: colors.surface, ...shadow.card },
  on: { backgroundColor: colors.navy700 },
  label: { ...type.small, fontWeight: "600" },
});
