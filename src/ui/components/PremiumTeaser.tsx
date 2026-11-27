import { Pressable, StyleSheet, Text, View } from "react-native";

import { formatMonthlyEquivalent } from "@/domain/premium";

import { colors, minTouch, radius, space, type } from "../tokens";
import { Icon } from "./Icon";

const GOLD = "#F2B544";

/** Profile card that opens Premium: a teaser for free Players, a status for Premium ones. */
export function PremiumTeaser({ isPremium, onPress }: { isPremium: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={isPremium ? "Premium (demo) is on. Opens Premium." : "Go Premium: no ads, advanced filters, Group tools. Opens Premium."}
      style={styles.card}
    >
      <View style={styles.crown}>
        <Icon name="crown" size={26} color={GOLD} />
      </View>
      <View style={styles.text}>
        <Text style={styles.title}>{isPremium ? "Premium (demo) is on" : "Go Premium"}</Text>
        <Text style={styles.body}>{isPremium ? "No ads · every filter · Group tools" : `No ads, advanced filters, Group tools · ${formatMonthlyEquivalent()}`}</Text>
      </View>
      <Icon name="chevron-right" size={24} color={colors.white} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.navy900, minHeight: minTouch },
  crown: { width: 48, height: 48, borderRadius: 24, backgroundColor: "rgba(242, 181, 68, 0.15)", alignItems: "center", justifyContent: "center" },
  text: { flex: 1, gap: 2 },
  title: { ...type.h2, color: colors.white },
  body: { ...type.small, color: "#D6E2EE" },
});
