import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useContext } from "react";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { formatMonthlyEquivalent, formatPremiumPrice } from "@/domain/premium";

import { colors, minTouch, radius, space, type } from "../tokens";
import { Button } from "./Button";
import { Card } from "./Card";
import { Icon } from "./Icon";

type Props = { isPremium: boolean; onStart: () => void; onEnd: () => void };

const GOLD = "#F2B544";

const FEATURES = [
  { label: "No ads", icon: "advertisements-off", pitch: "No launch ad, no pop-up every few taps, no ad blocks in menus or results.", where: "Everywhere in the app" },
  { label: "Advanced filters", icon: "filter-variant", pitch: "Verified only, lit, indoor, surface, open at a given time: find the right Venue in one tap.", where: "Map: tap the Filters chip at the top" },
  { label: "Booking help", icon: "calendar-check-outline", pitch: "Who to call, when to book and what to ask, for Venues that need a booking.", where: "Venue sheet of a Venue that needs booking" },
  { label: "Group tools", icon: "account-group-outline", pitch: "Repeat your Group every week and share an invite link in seconds.", where: "Groups: Start a group, then Repeat weekly and Share invite" },
  { label: "Alerts (after the demo)", icon: "bell-outline", pitch: "Be told when a Venue near you is confirmed accessible or a Group opens.", where: "Coming after the demo" },
];

const COMPARE: { label: string; free: string | boolean; premium: string | boolean }[] = [
  { label: "Map, AI search, Accessibility", free: true, premium: true },
  { label: "Groups, Check-in, Give", free: true, premium: true },
  { label: "Ads", free: "Shown", premium: "None" },
  { label: "Advanced filters", free: false, premium: true },
  { label: "Booking help", free: false, premium: true },
  { label: "Weekly Groups & invites", free: false, premium: true },
];

export function PremiumScreenContent({ isPremium, onStart, onEnd }: Props) {
  // Context read directly so the screen also renders without a SafeAreaProvider (tests).
  const insets = useContext(SafeAreaInsetsContext) ?? { top: 0, bottom: 0, left: 0, right: 0 };
  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: space.xxl + 96 + insets.bottom }]}>
        <View style={styles.hero}>
          <View style={styles.crown}>
            <Icon name="crown" size={36} color={GOLD} />
          </View>
          <Text style={styles.heroKicker}>PLAYABLE PREMIUM</Text>
          <Text style={styles.heroTitle} accessibilityRole="header">
            {isPremium ? "You’re Premium. Enjoy the game!" : "Less searching, more playing."}
          </Text>
          <Text style={styles.heroBody}>
            {isPremium ? "No ads, every filter, every Group tool. Thanks for supporting accessible sport." : "No ads, smarter filters and tools to run your Group, for less than a coffee a month."}
          </Text>
          <View style={styles.priceRow}>
            <Text style={styles.price}>{formatPremiumPrice()}</Text>
            <View style={styles.monthly}>
              <Text style={styles.monthlyText}>only {formatMonthlyEquivalent()}</Text>
            </View>
          </View>
          <Text style={styles.heroSmall}>Demo: no payment is taken · cancel anytime</Text>
        </View>

        <Text style={styles.h2} accessibilityRole="header">
          What you get
        </Text>
        {FEATURES.map((f) => (
          <View key={f.label} style={styles.feature}>
            <View style={styles.featureIcon}>
              <Icon name={f.icon} size={24} color={colors.navy700} />
            </View>
            <View style={styles.text}>
              <Text style={styles.featureTitle}>{f.label}</Text>
              <Text style={styles.body}>{f.pitch}</Text>
              <Text style={styles.small}>Try it: {f.where}</Text>
            </View>
          </View>
        ))}

        <Card style={styles.card}>
          <Text style={styles.h2} accessibilityRole="header">
            Free vs Premium
          </Text>
          <View style={[styles.cmpRow, styles.cmpHead]}>
            <Text style={[styles.cmpLabel, styles.small]} />
            <Text style={styles.cmpCol}>Free</Text>
            <Text style={[styles.cmpCol, styles.cmpPremium]}>Premium</Text>
          </View>
          {COMPARE.map((r) => (
            <View key={r.label} style={styles.cmpRow} accessible accessibilityLabel={`${r.label}: Free ${cellText(r.free)}, Premium ${cellText(r.premium)}`}>
              <Text style={styles.cmpLabel}>{r.label}</Text>
              <Cell v={r.free} />
              <Cell v={r.premium} strong />
            </View>
          ))}
        </Card>

        <Card style={[styles.card, styles.quote]}>
          <Icon name="format-quote-open" size={28} color={colors.navy700} />
          <Text style={styles.body}>“I find a lit, accessible court in seconds and my Saturday Group repeats itself. Worth it.”</Text>
          <Text style={styles.small}>Jordan, wheelchair basketball, Dorchester (demo Player)</Text>
        </Card>

        <Card style={styles.card}>
          <Text style={styles.h2} accessibilityRole="header">
            Always free
          </Text>
          <Text style={styles.body}>Every Accessibility pictogram, Check-in, Correction and Give stay free for everyone.</Text>
        </Card>

        {isPremium ? (
          <View style={styles.endBox}>
            <Text style={styles.body}>You have Premium (demo)</Text>
            <Button label="End Premium (demo)" variant="secondary" onPress={onEnd} />
          </View>
        ) : null}
      </ScrollView>

      {!isPremium ? (
        <View style={[styles.sticky, { paddingBottom: insets.bottom + space.md }]}>
          <Pressable onPress={onStart} accessibilityRole="button" accessibilityLabel="Start Premium (demo)" style={styles.cta}>
            <Icon name="crown" size={20} color={colors.navy900} />
            <Text style={styles.ctaText}>Start Premium</Text>
          </Pressable>
          <Text style={styles.stickySmall}>
            {formatPremiumPrice()} · Demo, no payment
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function cellText(v: string | boolean) {
  return v === true ? "included" : v === false ? "not included" : v;
}

function Cell({ v, strong = false }: { v: string | boolean; strong?: boolean }) {
  if (typeof v === "string") return <Text style={[styles.cmpCol, styles.small, strong && styles.cmpPremium]}>{v}</Text>;
  return (
    <View style={styles.cmpColBox}>
      <Icon name={v ? "check-circle" : "minus-circle-outline"} size={20} color={v ? (strong ? colors.yes : colors.navy700) : colors.unverified} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.md },
  hero: { backgroundColor: colors.navy900, borderRadius: radius.xl, padding: space.xl, gap: space.sm, overflow: "hidden" },
  crown: { width: 64, height: 64, borderRadius: 32, backgroundColor: "rgba(242, 181, 68, 0.15)", alignItems: "center", justifyContent: "center" },
  heroKicker: { ...type.label, color: GOLD, marginTop: space.sm },
  heroTitle: { ...type.title, color: colors.white },
  heroBody: { ...type.body, color: "#D6E2EE" },
  priceRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: space.sm, marginTop: space.sm },
  price: { ...type.h1, color: colors.white },
  monthly: { backgroundColor: GOLD, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 4 },
  monthlyText: { ...type.small, fontWeight: "700", color: colors.navy900 },
  heroSmall: { ...type.small, color: "#D6E2EE" },
  h2: { ...type.h2, color: colors.ink, marginTop: space.sm },
  feature: { flexDirection: "row", gap: space.md, backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.md, borderWidth: 1, borderColor: colors.line },
  featureIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.navy100, alignItems: "center", justifyContent: "center" },
  featureTitle: { ...type.body, fontWeight: "700", color: colors.ink },
  card: { gap: space.sm },
  body: { ...type.body, color: colors.ink, flexShrink: 1 },
  small: { ...type.small, color: colors.inkMuted },
  text: { flex: 1, gap: 2 },
  cmpRow: { flexDirection: "row", alignItems: "center", minHeight: minTouch, borderBottomWidth: 1, borderColor: colors.line },
  cmpHead: { minHeight: 32 },
  cmpLabel: { ...type.small, color: colors.ink, flex: 1 },
  cmpCol: { ...type.small, fontWeight: "700", color: colors.inkMuted, width: 76, textAlign: "center" },
  cmpColBox: { width: 76, alignItems: "center" },
  cmpPremium: { color: colors.navy700 },
  quote: { backgroundColor: colors.navy100 },
  endBox: { gap: space.sm },
  sticky: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: colors.surface, borderTopWidth: 1, borderColor: colors.line, paddingHorizontal: space.lg, paddingTop: space.md, gap: 4 },
  cta: { minHeight: 52, borderRadius: radius.pill, backgroundColor: GOLD, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm },
  ctaText: { ...type.h2, fontWeight: "700", color: colors.navy900 },
  stickySmall: { ...type.caption, color: colors.inkMuted, textAlign: "center" },
});
