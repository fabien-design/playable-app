import { router } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { colors, minTouch, radius, space, type } from "../tokens";
import { Icon } from "../components/Icon";
import { useAds } from "./AdProvider";

/** A simulated banner ad block for the menus (Groups, Give, Profile). Hidden for Premium Players. */
export function AdBanner() {
  const { adsOn, nextCreative } = useAds();
  const [ad] = useState(nextCreative);
  if (!adsOn) return null;
  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={() => Alert.alert("Demo ad", "This Sponsor is fictional, there is no real link.")}
        accessibilityRole="button"
        accessibilityLabel={`Ad. ${ad.sponsor}: ${ad.headline}. ${ad.cta}`}
        style={styles.card}
      >
        <View style={[styles.icon, { backgroundColor: ad.color }]}>
          <Icon name={ad.icon} size={26} color={colors.white} />
        </View>
        <View style={styles.text}>
          <View style={styles.row}>
            <View style={styles.adTag}>
              <Text style={styles.adTagText}>Ad</Text>
            </View>
            <Text style={styles.sponsor} numberOfLines={1}>
              {ad.sponsor}
            </Text>
          </View>
          <Text style={styles.headline}>{ad.headline}</Text>
          <Text style={[styles.cta, { color: ad.color }]}>{ad.cta} ›</Text>
        </View>
      </Pressable>
      <Pressable onPress={() => router.push("/premium")} accessibilityRole="button" accessibilityLabel="Remove ads with Premium" style={styles.remove}>
        <Text style={styles.removeText}>Remove ads</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 2 },
  card: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderStyle: "dashed", minHeight: minTouch },
  icon: { width: 52, height: 52, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  text: { flex: 1, gap: 2 },
  row: { flexDirection: "row", alignItems: "center", gap: space.xs },
  adTag: { backgroundColor: colors.ink, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 1 },
  adTagText: { ...type.caption, fontWeight: "700", color: colors.white },
  sponsor: { ...type.caption, color: colors.inkMuted, flexShrink: 1 },
  headline: { ...type.body, fontWeight: "700", color: colors.ink },
  cta: { ...type.small, fontWeight: "700" },
  remove: { alignSelf: "flex-end", minHeight: minTouch, minWidth: minTouch, justifyContent: "center", paddingHorizontal: space.sm },
  removeText: { ...type.caption, fontWeight: "600", color: colors.inkMuted, textDecorationLine: "underline" },
});
