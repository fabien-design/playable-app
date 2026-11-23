import { StyleSheet, Text, View } from "react-native";

import { Icon } from "./Icon";
import { colors, radius, space, type } from "../tokens";

export type PillVariant = "info" | "open" | "level" | "beginner";

const look: Record<PillVariant, { bg: string; fg: string }> = {
  info: { bg: colors.navy100, fg: colors.navy700 },
  open: { bg: colors.yesBg, fg: colors.yesText },
  level: { bg: colors.partialBg, fg: colors.partialText },
  beginner: { bg: colors.yesBg, fg: colors.yesText },
};

type Props = { label: string; variant?: PillVariant; icon?: string };

/** Small static tag: "Basketball", "Free", "Open · till 10 PM", "Level 2", "Beginners welcome". */
export function Pill({ label, variant = "info", icon }: Props) {
  const c = look[variant];
  return (
    <View style={[styles.base, icon ? styles.withIcon : null, { backgroundColor: c.bg }]}>
      {icon ? <Icon name={icon} size={14} color={c.fg} /> : null}
      <Text style={[styles.label, { color: c.fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs, alignSelf: "flex-start" },
  withIcon: { flexDirection: "row", alignItems: "center", gap: 4 },
  label: { ...type.small, fontWeight: "600" },
});
