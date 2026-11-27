import { StyleSheet, Text, View } from "react-native";

import { colors, radius, space, type } from "../tokens";
import { Icon } from "./Icon";

/** The Player's Home or Work on the Map, Google Maps style: icon and text label. */
export function PlacePin({ kind }: { kind: "home" | "work" }) {
  return (
    <View style={styles.chip}>
      <Icon name={kind === "home" ? "home" : "briefcase"} size={16} color={colors.navy900} />
      <Text style={styles.label}>{kind === "home" ? "Home" : "Work"}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
  },
  label: { ...type.body, fontWeight: "600", color: colors.navy900 },
});
