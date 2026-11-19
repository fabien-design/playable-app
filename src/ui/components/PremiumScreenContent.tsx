import { ScrollView, StyleSheet, Text, View } from "react-native";

import { formatPremiumPrice } from "@/domain/premium";

import { colors, space, type } from "../tokens";
import { Button } from "./Button";
import { Card } from "./Card";
import { Icon } from "./Icon";

type Props = { isPremium: boolean; onStart: () => void; onEnd: () => void };

const FEATURES = [
  { label: "No ads", icon: "advertisements-off" },
  { label: "Advanced filters", icon: "filter-variant" },
  { label: "Booking help", icon: "calendar-check-outline" },
  { label: "Group tools", icon: "account-group-outline" },
  { label: "Alerts (after the demo)", icon: "bell-outline" },
];

export function PremiumScreenContent({ isPremium, onStart, onEnd }: Props) {
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Card style={styles.card}>
        <Text style={styles.price}>{formatPremiumPrice()}</Text>
        <Text style={styles.small}>Demo: no payment is taken</Text>
        {FEATURES.map((f) => (
          <View key={f.label} style={styles.row}>
            <Icon name={f.icon} size={22} color={colors.navy700} />
            <Text style={styles.body}>{f.label}</Text>
          </View>
        ))}
      </Card>

      <Card style={styles.card}>
        <Text style={styles.h2} accessibilityRole="header">
          Always free
        </Text>
        <Text style={styles.body}>
          Every Accessibility pictogram, Check-in, Correction and Give stay free for everyone.
        </Text>
      </Card>

      {isPremium ? (
        <>
          <Text style={styles.body}>You have Premium (demo)</Text>
          <Button label="End Premium (demo)" variant="secondary" onPress={onEnd} />
        </>
      ) : (
        <Button label="Start Premium (demo)" onPress={onStart} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xxl },
  card: { gap: space.sm },
  price: { ...type.title, color: colors.ink },
  h2: { ...type.h2, color: colors.ink },
  body: { ...type.body, color: colors.ink, flexShrink: 1 },
  small: { ...type.small, color: colors.inkMuted },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 44 },
});
