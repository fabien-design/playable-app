import { StyleSheet, Text, View } from "react-native";

import { SPONSOR_FUNDS_MESSAGE } from "../../domain/donation";
import { colors, radius, space, type } from "../tokens";
import { Icon } from "./Icon";

type Props = { sponsors: { name: string; remainingUsd: number }[]; paused: boolean };

export function SponsorFunds({ sponsors, paused }: Props) {
  return (
    <View style={styles.box}>
      <Text style={styles.header} accessibilityRole="header">
        Donations are funded by
      </Text>
      {sponsors.map((s) => (
        <View key={s.name} style={styles.row}>
          <Text style={styles.name}>{s.name}</Text>
          <Text style={styles.left}>{`$${s.remainingUsd} left (demo)`}</Text>
        </View>
      ))}
      {paused ? (
        <View style={styles.warn} accessible accessibilityRole="alert" accessibilityLabel={SPONSOR_FUNDS_MESSAGE}>
          <Icon name="alert-outline" size={18} color={colors.partialText} />
          <Text style={styles.warnText}>{SPONSOR_FUNDS_MESSAGE}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.sm },
  header: { ...type.h2, color: colors.ink },
  row: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: space.sm },
  name: { ...type.body, fontWeight: "600", color: colors.ink, flexShrink: 1 },
  left: { ...type.body, color: colors.inkMuted },
  warn: { flexDirection: "row", alignItems: "center", gap: space.sm, backgroundColor: colors.partialBg, borderRadius: radius.md, padding: space.md },
  warnText: { ...type.small, fontWeight: "600", color: colors.partialText, flex: 1 },
});
