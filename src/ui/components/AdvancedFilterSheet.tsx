import { Pressable, StyleSheet, Switch, Text, View } from "react-native";

import { countActive, type AdvancedFilters } from "../../domain/advancedFilters";
import { colors, minTouch, space, type } from "../tokens";
import { PremiumLock } from "./PremiumLock";

type Props = {
  filters: AdvancedFilters;
  onChange: (f: AdvancedFilters) => void;
  isPremium: boolean;
  onLockedPress: () => void;
};

export function AdvancedFilterSheet({ filters, onChange, isPremium, onLockedPress }: Props) {
  const rows: { label: string; value: boolean; next: () => AdvancedFilters }[] = [
    { label: "Verified only", value: filters.verifiedOnly, next: () => ({ ...filters, verifiedOnly: !filters.verifiedOnly }) },
    { label: "Lighting", value: filters.lit, next: () => ({ ...filters, lit: !filters.lit }) },
    { label: "Indoor", value: filters.indoor, next: () => ({ ...filters, indoor: !filters.indoor }) },
    { label: "Open now", value: !!filters.openAt, next: () => ({ ...filters, openAt: filters.openAt ? null : new Date() }) },
  ];
  return (
    <View style={styles.wrap}>
      <Text style={styles.header} accessibilityRole="header">{`Filters (${countActive(filters)})`}</Text>
      {isPremium ? null : <PremiumLock label="Advanced filters" onPress={onLockedPress} />}
      {rows.map((r) => (
        <Pressable
          key={r.label}
          onPress={() => (isPremium ? onChange(r.next()) : onLockedPress())}
          accessibilityRole="switch"
          accessibilityLabel={r.label}
          accessibilityState={{ checked: r.value, disabled: !isPremium }}
          style={styles.row}
        >
          <Text style={[styles.label, !isPremium && { color: colors.inkMuted }]}>{r.label}</Text>
          <Switch value={r.value} disabled={!isPremium} onValueChange={() => onChange(r.next())} accessible={false} importantForAccessibility="no" />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm, padding: space.lg },
  header: { ...type.h2, color: colors.ink },
  row: { minHeight: minTouch, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.md },
  label: { ...type.body, color: colors.ink, flexShrink: 1 },
});
