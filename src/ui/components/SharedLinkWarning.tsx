import { StyleSheet, Text, View } from "react-native";

import { findSharedSource, type SharedSource } from "@/domain/sourceUrl";
import { colors, space, type } from "@/ui/tokens";

import { Icon } from "./Icon";

export function SharedLinkWarning({ url, sources }: { url: string; sources: readonly SharedSource[] }) {
  const match = findSharedSource(url, sources);
  if (!match) return null;
  return (
    <View style={styles.row} accessibilityLiveRegion="polite" accessible accessibilityRole="alert">
      <Icon name="information-outline" size={20} color={colors.navy700} />
      <Text style={styles.text}>This link was already shared: {match.name}. You can still read it again.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start", gap: space.sm },
  text: { ...type.small, color: colors.ink, flex: 1 },
});
