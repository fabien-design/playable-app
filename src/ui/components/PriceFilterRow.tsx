import { Pressable, StyleSheet, Text, View } from "react-native";

import { PRICE_OPTIONS, type PriceFilter } from "../../domain/venueFee";
import { colors, minTouch, radius, space, type } from "../tokens";
import { Icon } from "./Icon";

type Props = { value: PriceFilter; onChange: (v: PriceFilter) => void };

/** "Any price · Free · Paid": a radio group, free for every Player. Selection shows a check icon, not only color. */
export function PriceFilterRow({ value, onChange }: Props) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.title} accessibilityRole="header">Price</Text>
      <View style={styles.row} accessibilityRole="radiogroup">
        {PRICE_OPTIONS.map((o) => {
          const checked = o.value === value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
              accessibilityRole="radio"
              accessibilityLabel={o.label}
              accessibilityState={{ checked }}
              style={[styles.option, checked && styles.optionOn]}
            >
              {checked ? <Icon name="check" size={16} color={colors.white} /> : null}
              <Text style={[styles.label, { color: checked ? colors.white : colors.navy700 }]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.lg },
  title: { ...type.h2, color: colors.ink },
  row: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  option: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    minHeight: minTouch,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  optionOn: { backgroundColor: colors.navy700, borderColor: colors.navy700 },
  label: { ...type.small, fontWeight: "600" },
});
