import { StyleSheet, Text, View } from "react-native";

import { getSport, type SportKey } from "@/domain/catalog";

import { colors } from "../tokens";
import { Icon } from "./Icon";

type Props = {
  sport: SportKey;
  /** The Player's required accessibility is all Player-confirmed Yes: small green wheelchair badge. */
  accessible?: boolean;
  /** Selected or top result: bigger, accent orange. */
  selected?: boolean;
  /** Rank in the search results: the number replaces the sport icon. */
  rank?: number;
  /** Not in the search results. */
  dimmed?: boolean;
  /** The Venue charges a fee: small "$" badge at the opposite corner from the accessible badge. */
  paid?: boolean;
};

/** The map marker's look (40 pt navy circle with a white sport icon and ring; 56 pt orange when selected). */
export function VenuePin({ sport, accessible = false, selected = false, rank, dimmed = false, paid = false }: Props) {
  const big = selected || rank === 1;
  const size = big ? 56 : 40;
  return (
    // Padding leaves room for the badge, which sits outside the circle.
    <View style={[styles.wrap, dimmed && styles.dimmed]}>
      <View
        style={[
          styles.circle,
          { width: size, height: size, borderRadius: size / 2, backgroundColor: big ? colors.accent : colors.navy700 },
        ]}
      >
        {rank !== undefined ? (
          <Text style={[styles.rank, { fontSize: big ? 22 : 16 }]} maxFontSizeMultiplier={1.2}>
            {rank}
          </Text>
        ) : (
          <Icon name={getSport(sport).icon} size={big ? 28 : 20} color={colors.white} />
        )}
      </View>
      {accessible && !dimmed ? (
        <View style={styles.badge}>
          <Icon name="wheelchair-accessibility" size={12} color={colors.yes} />
        </View>
      ) : null}
      {paid && !dimmed ? (
        <View style={styles.paidBadge}>
          <Text style={styles.paidText} maxFontSizeMultiplier={1.2}>$</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 6 },
  dimmed: { opacity: 0.35 },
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
  rank: { color: colors.white, fontWeight: "800" },
  paidBadge: {
    position: "absolute",
    bottom: 0,
    left: 0,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.navy700,
    alignItems: "center",
    justifyContent: "center",
  },
  paidText: { color: colors.navy700, fontWeight: "800", fontSize: 12 },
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
