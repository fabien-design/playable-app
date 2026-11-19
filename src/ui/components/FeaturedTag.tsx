import { StyleSheet, Text, View } from "react-native";

import { colors, radius, space, type } from "../tokens";
import { Icon } from "./Icon";

export function FeaturedTag() {
  return (
    <View style={styles.tag} accessible accessibilityLabel="Featured">
      <Icon name="star-circle-outline" size={16} color={colors.navy700} />
      <Text style={styles.text}>Featured</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.navy700,
    backgroundColor: colors.surface,
  },
  text: { ...type.caption, fontWeight: "700", color: colors.navy700 },
});
