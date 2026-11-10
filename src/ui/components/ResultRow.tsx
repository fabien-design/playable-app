import { Pressable, StyleSheet, Text, View } from "react-native";

import { formatMiles } from "@/domain/distance";
import type { RankedResult } from "@/domain/ranking";

import { colors, radius, space, type } from "../tokens";
import { Icon } from "./Icon";
import { StatePill } from "./StatePill";

type Props = { result: RankedResult; name: string; onPress: () => void };

/** One search result: rank, name, score, distance, required pictograms, top 3 reasons, warnings. */
export function ResultRow({ result, name, onPress }: Props) {
  const reasons = result.reasons.slice(0, 3);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Result ${result.rank}: ${name}, score ${result.score}, ${formatMiles(result.distanceMi)}. ${reasons.join(". ")}${
        result.warnings.length ? `. Warnings: ${result.warnings.join(". ")}` : ""
      }`}
      accessibilityHint="Shows this Venue on the map"
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={[styles.rank, result.rank === 1 && styles.rankTop]}>
        <Text style={styles.rankText}>{result.rank}</Text>
      </View>
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.name}>{name}</Text>
          <Text style={styles.score}>{result.score}</Text>
        </View>
        <Text style={styles.muted}>{formatMiles(result.distanceMi)}</Text>
        {result.required.length > 0 ? (
          <View style={styles.pills}>
            {result.required.map((r) => (
              <StatePill key={r.key} pictogram={r.key} state={r.state} estimated={r.estimated} />
            ))}
          </View>
        ) : null}
        {reasons.length > 0 ? <Text style={styles.reasons}>{reasons.join(" · ")}</Text> : null}
        {result.warnings.map((w) => (
          <View key={w} style={styles.warning}>
            <Icon name="alert-outline" size={14} color={colors.partialText} />
            <Text style={styles.warningText}>{w}</Text>
          </View>
        ))}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: space.md, paddingVertical: space.md, borderBottomWidth: 1, borderColor: colors.line },
  pressed: { opacity: 0.7 },
  rank: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.navy700,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  rankTop: { backgroundColor: colors.accent },
  rankText: { color: colors.white, fontWeight: "700", fontSize: 14 },
  body: { flex: 1, gap: 4 },
  titleRow: { flexDirection: "row", justifyContent: "space-between", gap: space.sm },
  name: { ...type.body, fontWeight: "700", color: colors.ink, flexShrink: 1 },
  score: {
    ...type.small,
    fontWeight: "700",
    color: colors.navy700,
    backgroundColor: colors.navy100,
    borderRadius: radius.pill,
    paddingHorizontal: space.sm,
    overflow: "hidden",
  },
  muted: { ...type.small, color: colors.inkMuted },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  reasons: { ...type.small, color: colors.ink },
  warning: { flexDirection: "row", alignItems: "center", gap: 4 },
  warningText: { ...type.caption, color: colors.partialText, flexShrink: 1 },
});
