import { useContext, useEffect, useState } from "react";
import { Alert, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import type { AdCreative } from "@/domain/ads";

import { colors, minTouch, radius, space, type } from "../tokens";
import { Icon } from "../components/Icon";

export const CLOSE_AFTER_S = 3;

type Props = { ad: AdCreative | null; onClose: () => void; onRemoveAds: () => void };

/** Full-screen simulated ad: labeled "Ad", closable after 3 seconds, with a way to remove ads (Premium). */
export function AdInterstitial({ ad, onClose, onRemoveAds }: Props) {
  return (
    <Modal visible={ad !== null} animationType="fade" transparent onRequestClose={() => undefined} statusBarTranslucent>
      {ad ? <Body ad={ad} onClose={onClose} onRemoveAds={onRemoveAds} /> : null}
    </Modal>
  );
}

function Body({ ad, onClose, onRemoveAds }: { ad: AdCreative; onClose: () => void; onRemoveAds: () => void }) {
  const insets = useContext(SafeAreaInsetsContext) ?? { top: 0, bottom: 0, left: 0, right: 0 };
  const [left, setLeft] = useState(CLOSE_AFTER_S);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  const canClose = left <= 0;

  return (
    <View style={[styles.backdrop, { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg }]}>
      <View style={styles.card} accessibilityViewIsModal>
        <View style={styles.top}>
          <View style={styles.adTag} accessible accessibilityLabel="Advertisement">
            <Text style={styles.adTagText}>Ad</Text>
          </View>
          <Pressable
            onPress={canClose ? onClose : undefined}
            disabled={!canClose}
            accessibilityRole="button"
            accessibilityLabel={canClose ? "Close the ad" : `Close available in ${left} seconds`}
            accessibilityState={{ disabled: !canClose }}
            style={styles.close}
          >
            {canClose ? <Icon name="close" size={22} color={colors.ink} /> : <Text style={styles.count}>{left}</Text>}
          </Pressable>
        </View>

        <View style={[styles.hero, { backgroundColor: ad.color }]}>
          <Icon name={ad.icon} size={88} color={colors.white} />
        </View>
        <Text style={styles.sponsor}>{ad.sponsor}</Text>
        <Text style={styles.headline} accessibilityRole="header">
          {ad.headline}
        </Text>
        <Text style={styles.body}>{ad.body}</Text>

        <Pressable
          onPress={() => Alert.alert("Demo ad", "This Sponsor is fictional, there is no real link.")}
          accessibilityRole="button"
          accessibilityLabel={`${ad.cta}, ${ad.sponsor}`}
          style={[styles.cta, { backgroundColor: ad.color }]}
        >
          <Text style={styles.ctaText}>{ad.cta}</Text>
        </Pressable>

        <Pressable onPress={onRemoveAds} accessibilityRole="button" accessibilityLabel="Remove ads with Premium" style={styles.remove}>
          <Icon name="crown-outline" size={18} color={colors.navy700} />
          <Text style={styles.removeText}>Remove ads with Premium</Text>
        </Pressable>
        <Text style={styles.note}>Simulated ad for the demo.</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(11, 42, 69, 0.85)", justifyContent: "center", paddingHorizontal: space.lg },
  card: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: space.lg, gap: space.sm },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  adTag: { backgroundColor: colors.ink, borderRadius: radius.sm, paddingHorizontal: space.sm, paddingVertical: 2 },
  adTagText: { ...type.caption, fontWeight: "700", color: colors.white },
  close: { width: minTouch, height: minTouch, borderRadius: minTouch / 2, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center" },
  count: { ...type.body, fontWeight: "700", color: colors.inkMuted },
  hero: { borderRadius: radius.lg, paddingVertical: space.xxl, alignItems: "center", justifyContent: "center", marginVertical: space.sm },
  sponsor: { ...type.label, color: colors.inkMuted },
  headline: { ...type.h1, color: colors.ink },
  body: { ...type.body, color: colors.ink },
  cta: { minHeight: minTouch + 4, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", marginTop: space.sm },
  ctaText: { ...type.body, fontWeight: "700", color: colors.white },
  remove: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.xs, minHeight: minTouch },
  removeText: { ...type.small, fontWeight: "700", color: colors.navy700 },
  note: { ...type.caption, color: colors.inkMuted, textAlign: "center" },
});
