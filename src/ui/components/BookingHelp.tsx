import { StyleSheet, Text, View } from "react-native";

import { colors, radius, space, type } from "../tokens";
import { Icon } from "./Icon";
import { PremiumLock } from "./PremiumLock";

type Props = { accessType: "public" | "booking" | "members"; isPremium: boolean; onLockedPress: () => void };

const CHECKLIST = [
  "Ask: is the court or pitch free at your time, and is there an accessible entrance?",
  "Bring: your booking confirmation, ID and any gear you need.",
  "Book: at least a few days ahead, and again the day before to confirm.",
];

export function BookingHelp({ accessType, isPremium, onLockedPress }: Props) {
  if (accessType !== "booking") return null;
  if (!isPremium) return <PremiumLock label="Booking help" onPress={onLockedPress} />;
  return (
    <View style={styles.box} accessible accessibilityLabel="Booking help checklist">
      <View style={styles.head}>
        <Icon name="clipboard-check-outline" size={20} color={colors.navy700} />
        <Text style={styles.title} accessibilityRole="header">
          Booking help
        </Text>
      </View>
      {CHECKLIST.map((item) => (
        <View key={item} style={styles.row}>
          <Icon name="check-circle-outline" size={18} color={colors.navy700} />
          <Text style={styles.item}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.sm, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.navy100 },
  head: { flexDirection: "row", alignItems: "center", gap: space.sm },
  title: { ...type.h2, color: colors.ink },
  row: { flexDirection: "row", gap: space.sm, alignItems: "flex-start" },
  item: { ...type.body, color: colors.ink, flex: 1 },
});
