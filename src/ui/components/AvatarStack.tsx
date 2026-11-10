import { StyleSheet, Text, View } from "react-native";

import { colors } from "../tokens";

type Props = { initials: string[] };

const SIZE = 28;
const PALETTE = [colors.navy700, colors.accent, colors.yes];

/** Up to 3 overlapping circles with initials. The "7/10 going" text next to it carries the count. */
export function AvatarStack({ initials }: Props) {
  const shown = initials.slice(0, 3);
  return (
    <View style={styles.row} accessible accessibilityLabel={`Players: ${shown.join(", ")}`}>
      {shown.map((ini, i) => (
        <View
          key={`${ini}-${i}`}
          style={[styles.avatar, { backgroundColor: PALETTE[i % PALETTE.length], marginLeft: i === 0 ? 0 : -8 }]}
        >
          {/* The circle is a fixed 28 pt shape, so the initials cap their scaling. */}
          <Text style={styles.text} maxFontSizeMultiplier={1.3}>
            {ini}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row" },
  avatar: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: 2,
    borderColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { fontSize: 10, lineHeight: 12, fontWeight: "700", color: colors.white },
});
