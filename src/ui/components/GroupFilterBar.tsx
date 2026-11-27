import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { getSport, type SportKey } from "../../domain/catalog";
import {
  DISTANCE_OPTIONS,
  distanceLabel,
  EMPTY_GROUP_FILTER,
  isFilterActive,
  LEVEL_OPTIONS,
  type GroupFilter,
} from "../../domain/groupFilters";
import { colors, minTouch, space, type } from "../tokens";
import { Chip } from "./Chip";

type Props = { value: GroupFilter; onChange: (f: GroupFilter) => void; sports: SportKey[] };

export function GroupFilterBar({ value, onChange, sports }: Props) {
  return (
    <View style={styles.wrap}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        <Chip label="All sports" selected={value.sport === null} onPress={() => onChange({ ...value, sport: null })} />
        {sports.map((k) => {
          const s = getSport(k);
          return (
            <Chip
              key={k}
              label={s.label}
              icon={s.icon}
              selected={value.sport === k}
              onPress={() => onChange({ ...value, sport: k })}
            />
          );
        })}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {DISTANCE_OPTIONS.map((mi) => (
          <Chip
            key={String(mi)}
            label={distanceLabel(mi)}
            selected={value.maxMi === mi}
            onPress={() => onChange({ ...value, maxMi: mi })}
          />
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {LEVEL_OPTIONS.map((o) => (
          <Chip
            key={String(o.value)}
            label={o.label}
            icon={o.value === "beginner" ? "sprout-outline" : undefined}
            selected={(value.level ?? null) === o.value}
            onPress={() => onChange({ ...value, level: o.value })}
          />
        ))}
      </ScrollView>
      <View style={styles.row}>
        <Chip
          label="Adaptive only"
          icon="wheelchair-accessibility"
          selected={value.adaptiveOnly}
          onPress={() => onChange({ ...value, adaptiveOnly: !value.adaptiveOnly })}
        />
        {isFilterActive(value) ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear filters"
            onPress={() => onChange(EMPTY_GROUP_FILTER)}
            style={styles.clear}
          >
            <Text style={styles.clearText}>Clear filters</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  row: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingVertical: space.xs },
  clear: { minHeight: minTouch, minWidth: minTouch, justifyContent: "center", paddingHorizontal: space.md },
  clearText: { ...type.small, fontWeight: "600", color: colors.navy700, textDecorationLine: "underline" },
});
