import { StyleSheet, View } from "react-native";

import { getSport, type SportKey } from "@/domain/catalog";

import { colors } from "../tokens";
import { Icon } from "./Icon";

type Props = {
  sport: SportKey;
  /** The Player's required accessibility is all Player-confirmed Yes: small green wheelchair badge. */
  accessible?: boolean;
  /** Selected or top result: bigger, accent orange. */
  selected?: boolean;
};

/** The map marker's look (40 pt navy circle with a white sport icon and ring; 56 pt orange when selected). */
export function VenuePin({ sport, accessible = false, selected = false }: Props) {
  const size = selected ? 56 : 40;
  return (
    // Padding leaves room for the badge, which sits outside the circle.
    <View style={styles.wrap}>
      <View
        style={[
          styles.circle,
          { width: size, height: size, borderRadius: size / 2, backgroundColor: selected ? colors.accent : colors.navy700 },
        ]}
      >
        <Icon name={getSport(sport).icon} size={selected ? 28 : 20} color={colors.white} />
      </View>
      {accessible ? (
        <View style={styles.badge}>
          <Icon name="wheelchair-accessibility" size={12} color={colors.yes} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 6 },
  circle: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: colors.white,
    shadowColor: colors.navy900,
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  badge: {
    position: "absolute",
    top: 0,
    right: 0,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.yesBg,
    borderWidth: 1.5,
    borderColor: colors.yes,
    alignItems: "center",
    justifyContent: "center",
  },
});
