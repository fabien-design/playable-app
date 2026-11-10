import { StyleSheet, Text, View } from "react-native";

import { colors, radius, space, type } from "../tokens";
import { Icon } from "./Icon";

type Props = { text: string; icon?: string };

/** Safety note on navy100: "Public venues only · report any behavior · code of conduct". */
export function Banner({ text, icon = "shield-check-outline" }: Props) {
  return (
    <View style={styles.base} accessible accessibilityRole="text" accessibilityLabel={text}>
      <Icon name={icon} size={20} color={colors.navy700} />
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    backgroundColor: colors.navy100,
    borderRadius: radius.md,
    padding: space.md,
  },
  text: { ...type.caption, color: colors.navy900, flex: 1 },
});
