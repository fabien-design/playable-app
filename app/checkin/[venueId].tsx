// Modal: Targeted questions after "I played here". The Check-in itself (+20) was recorded before opening.
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { answerQuestion, useCheckin } from "@/data/checkins";
import { useActivePlayer } from "@/data/hooks";
import { usePlayerLocation } from "@/data/location";
import { useVenueView } from "@/data/venues";
import { getPictogram, HOURS_QUESTION, type FieldKey, type ObservationValue, type PictogramKey } from "@/domain/catalog";
import type { FieldStatus } from "@/domain/confidence";
import { DONATION, POINTS } from "@/domain/points";
import { whyThisQuestion } from "@/domain/whyQuestion";
import { Button } from "@/ui/components/Button";
import { ConfidenceBar } from "@/ui/components/ConfidenceBar";
import { Icon } from "@/ui/components/Icon";
import { colors, minTouch, radius, space, type } from "@/ui/tokens";

type Question = { field: FieldKey; icon: string; label: string; text: string; options: readonly { label: string; value: ObservationValue | null }[] };

function questionFor(field: FieldKey): Question {
  if (field === "hours") return { field, icon: "clock-outline", label: "Opening hours", text: HOURS_QUESTION.question, options: HOURS_QUESTION.options };
  const p = getPictogram(field);
  return { field, icon: p.icon, label: p.label, text: p.question, options: p.options };
}

// Each answer has its own icon AND text: never color alone.
const ANSWER_LOOK: Record<ObservationValue | "unsure", { icon: string; color: string; bg: string; text: string }> = {
  yes: { icon: "check-circle", color: colors.yes, bg: colors.yesBg, text: colors.ink },
  partial: { icon: "circle-half-full", color: colors.partial, bg: colors.partialBg, text: colors.ink },
  no: { icon: "close-circle", color: colors.no, bg: colors.noBg, text: colors.ink },
  unsure: { icon: "help-circle", color: colors.unverifiedText, bg: colors.unverifiedBg, text: colors.ink },
};

const GOLD = "#F6C445";

export default function CheckinScreen() {
  const { venueId, checkinId, before } = useLocalSearchParams<{ venueId: string; checkinId: string; before?: string }>();
  const insets = useSafeAreaInsets();
  const location = usePlayerLocation();
  const venue = useVenueView(venueId, location.origin);
  const checkin = useCheckin(checkinId);
  const player = useActivePlayer();
  const [index, setIndex] = useState(0);
  const [earned, setEarned] = useState<number>(POINTS.checkin);
  const [balance, setBalance] = useState<number | null>(null);

  if (!venue || !checkin) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Stack.Screen options={{ headerShown: false }} />
        <Text style={styles.onDark}>Loading…</Text>
      </View>
    );
  }

  const questions = checkin.askedFields.map(questionFor);
  const done = index >= questions.length;
  const q = questions[index];

  const answer = (value: ObservationValue | null) => {
    const r = answerQuestion(checkin.id, q.field, value);
    if (r.ok) {
      setEarned((e) => e + r.earned);
      setBalance(r.balance);
    }
    setIndex((i) => i + 1);
  };

  const status: FieldStatus | null = q ? (q.field === "hours" ? venue.summary.hours : venue.summary.pictograms[q.field as PictogramKey]) : null;
  const why =
    q && status ? whyThisQuestion(q.label, status, q.field !== "hours" && (player?.needs ?? []).includes(q.field as PictogramKey), new Date()) : "";

  return (
    <View style={[styles.screen, { paddingTop: insets.top + space.sm, paddingBottom: insets.bottom + space.md }]}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Close" style={styles.close} hitSlop={8}>
          <Icon name="close" size={22} color={colors.white} />
        </Pressable>
        {!done ? (
          <>
            <View style={styles.progress} accessible accessibilityLabel={`Question ${index + 1} of ${questions.length}`}>
              {questions.map((x, i) => (
                <View key={x.field} style={[styles.bar, i <= index && styles.barOn]} />
              ))}
            </View>
            <Text style={styles.counter}>{`${index + 1} of ${questions.length}`}</Text>
          </>
        ) : (
          <View style={styles.flex} />
        )}
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {!done ? (
          <>
            <View style={styles.hero}>
              <View style={styles.heroIcon}>
                <Icon name={q.icon} size={40} color={GOLD} />
              </View>
              <Text style={styles.kicker}>Thanks for playing at</Text>
              <Text style={styles.venue} accessibilityRole="header">
                {venue.name}
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.question} accessibilityRole="header">
                {q.text}
              </Text>
              {q.options.map((o) => {
                const look = ANSWER_LOOK[o.value ?? "unsure"];
                return (
                  <Pressable
                    key={o.label}
                    onPress={() => answer(o.value)}
                    accessibilityRole="button"
                    accessibilityLabel={o.value ? `${o.label}, plus ${POINTS.answer} points` : `${o.label}, no points`}
                    style={({ pressed }) => [styles.option, { backgroundColor: look.bg, borderColor: look.color }, pressed && styles.pressed]}
                  >
                    <Icon name={look.icon} size={26} color={look.color} />
                    <Text style={[styles.optionText, { color: look.text }]}>{o.label}</Text>
                  </Pressable>
                );
              })}
              <Text style={styles.why}>
                <Text style={styles.whyLead}>Why this question? </Text>
                {why}
              </Text>
            </View>
          </>
        ) : (
          <View style={styles.card} accessibilityLiveRegion="polite">
            <View style={styles.endTop}>
              <Icon name="check-circle" size={56} color={colors.yes} />
              <Text style={styles.thanks} accessibilityRole="header">
                Thanks! +{earned} points
              </Text>
              <Text style={styles.body}>This Venue is now more reliable for the next Player.</Text>
            </View>
            <ConfidenceBar
              segments={venue.summary.segments}
              lastConfirmedDaysAgo={venue.summary.lastConfirmedDaysAgo}
              playerCount={venue.summary.playerCount}
              fromSegments={before !== undefined ? Number(before) : undefined}
            />
            {balance !== null ? <Text style={styles.muted}>Your balance: {balance} points</Text> : null}
            {balance !== null && balance >= DONATION.points ? (
              <View style={styles.give}>
                <Text style={styles.giveText}>You can now give ${DONATION.usd} to a partner charity.</Text>
                <Button
                  label={`Give $${DONATION.usd} →`}
                  icon="heart"
                  onPress={() => {
                    router.back();
                    router.push("/give");
                  }}
                  accessibilityLabel={`Go to Give to donate ${DONATION.usd} dollars`}
                />
              </View>
            ) : null}
            <Button label="Done" variant={balance !== null && balance >= DONATION.points ? "secondary" : "primary"} onPress={() => router.back()} />
          </View>
        )}
      </ScrollView>

      {!done ? (
        <View style={styles.footer}>
          <Pressable
            onPress={() => setIndex((i) => i + 1)}
            accessibilityRole="button"
            accessibilityLabel="Skip this question, no points"
            style={styles.skip}
          >
            <Text style={styles.skipText}>Skip</Text>
          </Pressable>
          <View style={styles.pts} accessible accessibilityLabel={`Answer for plus ${POINTS.answer} points`}>
            <Icon name="star-four-points" size={18} color={colors.ink} />
            <Text style={styles.ptsText}>{`+${POINTS.answer} pts`}</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.navy900 },
  center: { alignItems: "center", justifyContent: "center" },
  flex: { flex: 1 },
  onDark: { ...type.body, color: colors.white },
  topBar: { flexDirection: "row", alignItems: "center", gap: space.lg, paddingHorizontal: space.lg },
  close: {
    width: minTouch,
    height: minTouch,
    borderRadius: minTouch / 2,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  progress: { flex: 1, flexDirection: "row", gap: space.sm, justifyContent: "center" },
  bar: { width: 40, height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.3)" },
  barOn: { backgroundColor: colors.white },
  counter: { ...type.small, fontWeight: "700", color: colors.white },
  content: { padding: space.lg, gap: space.xl, flexGrow: 1 },
  hero: { alignItems: "center", gap: space.sm, paddingTop: space.lg },
  heroIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: space.sm,
  },
  kicker: { ...type.body, color: "rgba(255,255,255,0.85)", textAlign: "center" },
  venue: { ...type.h1, color: colors.white, textAlign: "center" },
  card: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: space.xl, gap: space.md },
  question: { ...type.h2, color: colors.ink, marginBottom: space.xs },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    minHeight: 56,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.lg,
    borderWidth: 2,
  },
  pressed: { opacity: 0.75 },
  optionText: { ...type.body, fontWeight: "700", flexShrink: 1 },
  why: { ...type.small, color: colors.inkMuted },
  whyLead: { fontWeight: "700", color: colors.navy700 },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.xl, paddingTop: space.sm },
  skip: { minHeight: minTouch, minWidth: minTouch, justifyContent: "center" },
  skipText: { ...type.body, fontWeight: "600", color: colors.white },
  pts: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    backgroundColor: GOLD,
    borderRadius: radius.pill,
    paddingHorizontal: space.lg,
    minHeight: minTouch,
  },
  ptsText: { ...type.body, fontWeight: "700", color: colors.ink },
  endTop: { alignItems: "center", gap: space.sm },
  give: { backgroundColor: colors.yesBg, borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  giveText: { ...type.body, fontWeight: "600", color: colors.yesText, textAlign: "center" },
  thanks: { ...type.title, color: colors.ink, textAlign: "center" },
  body: { ...type.body, color: colors.ink, textAlign: "center" },
  muted: { ...type.small, color: colors.inkMuted, textAlign: "center" },
});
