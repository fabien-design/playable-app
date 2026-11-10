import { StyleSheet, Text, View } from "react-native";

import { getPictogram, type PictogramKey, type PictogramState } from "@/domain/catalog";
import { pictogramStateSpoken, pictogramStateText } from "@/domain/format";

import { stateStyle } from "../stateStyle";
import { radius, space, type } from "../tokens";
import { Icon } from "./Icon";

type Props = { pictogram: PictogramKey; state: PictogramState; estimated?: boolean };

/** Small pill "✓ Accessible route" in the state colors, with the state in words for screen readers. */
export function StatePill({ pictogram, state, estimated = false }: Props) {
  const s = stateStyle[state];
  const label = getPictogram(pictogram).label;
  const isEstimated = state === "yes" && estimated;
  return (
    <View
      style={[styles.base, { backgroundColor: s.bg, borderColor: s.color, borderStyle: isEstimated ? "dashed" : "solid" }]}
      accessible
      accessibilityLabel={`${label}: ${pictogramStateSpoken(state, { estimated: isEstimated })}`}
    >
      <Icon name={s.badgeIcon} size={12} color={s.text} />
      <Text style={[styles.text, { color: s.text }]}>
        {label}
        {isEstimated ? ` · ${pictogramStateText(state, { estimated: true })}` : ""}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    alignSelf: "flex-start",
  },
  text: { ...type.caption, fontWeight: "600" },
});
