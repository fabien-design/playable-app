import { Pressable, StyleSheet, Text, View } from "react-native";

import { PICTOGRAMS, type PictogramKey } from "../../domain/catalog";
import { togglePictogramKey } from "../../domain/pictogramFilters";
import { colors, minTouch, radius, space, type } from "../tokens";
import { Icon } from "./Icon";
import { PremiumLock } from "./PremiumLock";

type Props = {
  value: PictogramKey[];
  onChange: (next: PictogramKey[]) => void;
  isPremium: boolean;
  onLockedPress: () => void;
};

export function PictogramFilterGrid({ value, onChange, isPremium, onLockedPress }: Props) {
  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">Accessibility</Text>
        {value.length > 0 ? (
          <Pressable
            onPress={() => onChange([])}
            accessibilityRole="button"
            accessibilityLabel="Clear accessibility filters"
            style={styles.clear}
          >
            <Text style={styles.clearText}>Clear</Text>
          </Pressable>
        ) : null}
      </View>
      <Text style={styles.caption}>Shows only Venues where each one was confirmed by a Player.</Text>
      <View style={styles.grid}>
        {PICTOGRAMS.map((p) => {
          const checked = value.includes(p.key);
          return (
            <Pressable
              key={p.key}
              onPress={() => onChange(togglePictogramKey(value, p.key))}
              accessibilityRole="checkbox"
              accessibilityLabel={p.label}
              accessibilityState={{ checked }}
              style={[styles.toggle, checked && styles.toggleOn]}
            >
              <Icon name={p.icon as never} size={18} color={checked ? colors.white : colors.navy700} />
              <Text style={[styles.toggleText, checked && styles.toggleTextOn]}>{p.label}</Text>
              {checked ? <Icon name="check" size={16} color={colors.white} /> : null}
            </Pressable>
          );
        })}
      </View>
      <View style={styles.save}>
        {isPremium ? (
          <Text style={styles.caption}>Saved filters arrive after the demo.</Text>
        ) : (
          <PremiumLock label="Save filters" onPress={onLockedPress} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: space.lg, paddingTop: space.sm },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: minTouch },
  title: { ...type.h2, color: colors.ink },
  clear: { minHeight: minTouch, justifyContent: "center", paddingHorizontal: space.sm },
  clearText: { ...type.small, fontWeight: "700", color: colors.navy700 },
  caption: { ...type.small, color: colors.inkMuted },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space.sm, marginTop: space.md },
  toggle: {
    minHeight: minTouch,
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  toggleOn: { backgroundColor: colors.navy700, borderColor: colors.navy700 },
  toggleText: { ...type.small, color: colors.ink, flexShrink: 1 },
  toggleTextOn: { color: colors.white, fontWeight: "700" },
  save: { marginTop: space.md, marginBottom: space.sm },
});
