import { StyleSheet, Text, View } from "react-native";

import { PICTOGRAM_STATES, PICTOGRAM_STATE_LABELS } from "@/domain/catalog";

import { stateStyle } from "../stateStyle";
import { space, type } from "../tokens";

/** "● Yes ● Partial ● No ● Unverified": colored dots with words. */
export function StateLegend() {
  return (
    <View style={styles.row} accessible accessibilityLabel="Legend: Yes, Partial, No, Unverified">
      {PICTOGRAM_STATES.map((st) => (
        <View key={st} style={styles.item}>
          <View style={[styles.dot, { backgroundColor: stateStyle[st].color }]} />
          <Text style={[styles.text, { color: stateStyle[st].text }]}>{PICTOGRAM_STATE_LABELS[st]}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  item: { flexDirection: "row", alignItems: "center", gap: space.xs },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { ...type.caption },
});
