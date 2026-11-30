import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radius, space, type } from "../tokens";
import { Icon } from "./Icon";

type Props = { offer: { sportLabel: string; shop: string; title: string; body: string } | null; onPress: () => void };

export function AffiliateCard({ offer, onPress }: Props) {
  if (!offer) return null;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Gear for ${offer.sportLabel}: ${offer.title}, ${offer.shop}. Affiliate link, Sport Near Me may earn a commission.`}
      style={({ pressed }) => [styles.card, { opacity: pressed ? 0.85 : 1 }]}
    >
      <View style={styles.head}>
        <Icon name="shopping-outline" size={20} color={colors.navy700} />
        <Text style={styles.header}>{`Gear for ${offer.sportLabel}`}</Text>
      </View>
      <Text style={styles.title}>{offer.title}</Text>
      <Text style={styles.body}>{offer.body}</Text>
      <Text style={styles.shop}>{offer.shop}</Text>
      <Text style={styles.disclosure}>Affiliate link: Sport Near Me may earn a commission</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { minHeight: 44, gap: space.xs, padding: space.lg, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.surface },
  head: { flexDirection: "row", alignItems: "center", gap: space.sm },
  header: { ...type.label, color: colors.inkMuted },
  title: { ...type.body, fontWeight: "700", color: colors.ink },
  body: { ...type.body, color: colors.ink },
  shop: { ...type.small, fontWeight: "600", color: colors.navy700 },
  disclosure: { ...type.small, color: colors.inkMuted },
});
