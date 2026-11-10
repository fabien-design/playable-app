// Modal: Targeted questions after "I played here". The Check-in itself (+20) was recorded before opening.
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { answerQuestion, useCheckin } from "@/data/checkins";
import { usePlayerLocation } from "@/data/location";
import { useVenueView } from "@/data/venues";
import { getPictogram, HOURS_QUESTION, type FieldKey, type ObservationValue } from "@/domain/catalog";
import { POINTS } from "@/domain/points";
import { Button } from "@/ui/components/Button";
import { Icon } from "@/ui/components/Icon";
import { colors, radius, space, type } from "@/ui/tokens";

type Question = { field: FieldKey; icon: string; text: string; options: readonly { label: string; value: ObservationValue | null }[] };

function questionFor(field: FieldKey): Question {
  if (field === "hours") return { field, icon: "clock-outline", text: HOURS_QUESTION.question, options: HOURS_QUESTION.options };
  const p = getPictogram(field);
  return { field, icon: p.icon, text: p.question, options: p.options };
}

export default function CheckinScreen() {
  const { venueId, checkinId } = useLocalSearchParams<{ venueId: string; checkinId: string }>();
  const insets = useSafeAreaInsets();
  const location = usePlayerLocation();
  const venue = useVenueView(venueId, location.origin);
  const checkin = useCheckin(checkinId);
  const [index, setIndex] = useState(0);
  const [earned, setEarned] = useState<number>(POINTS.checkin);
  const [balance, setBalance] = useState<number | null>(null);

  if (!venue || !checkin) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: "I played here" }} />
        <Text style={styles.muted}>Loading…</Text>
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

  return (
    <>
      <Stack.Screen options={{ title: "I played here" }} />
      <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: space.xxl + insets.bottom }]}>
        <Text style={styles.kicker}>You played at</Text>
        <Text style={styles.venue} accessibilityRole="header">
          {venue.name}
        </Text>

        {!done ? (
          <>
            <View style={styles.progressRow} accessible accessibilityLabel={`Question ${index + 1} of ${questions.length}`}>
              {questions.map((x, i) => (
                <View key={x.field} style={[styles.dot, i <= index && styles.dotOn]} />
              ))}
            </View>
            <Text style={styles.muted}>
              Question {index + 1} of {questions.length} · about 10 seconds
            </Text>
            <View style={styles.qCard}>
              <View style={styles.qIcon}>
                <Icon name={q.icon} size={32} color={colors.navy700} />
              </View>
              <Text style={styles.question} accessibilityRole="header">
                {q.text}
              </Text>
            </View>
            <View style={styles.grid}>
              {q.options.map((o) => (
                <Pressable
                  key={o.label}
                  onPress={() => answer(o.value)}
                  accessibilityRole="button"
                  accessibilityLabel={o.value ? `${o.label}, plus ${POINTS.answer} points` : `${o.label}, no points`}
                  style={({ pressed }) => [styles.answer, o.value === null && styles.answerUnsure, pressed && styles.pressed]}
                >
                  <Text style={[styles.answerText, o.value === null && styles.answerUnsureText]}>{o.label}</Text>
                  {o.value ? <Text style={styles.answerPts}>+{POINTS.answer}</Text> : null}
                </Pressable>
              ))}
            </View>
            <Text style={styles.muted}>Check-in: +{POINTS.checkin} points. Each answer: +{POINTS.answer}. “Not sure” is fine and gives no points.</Text>
          </>
        ) : (
          <View style={styles.end} accessibilityLiveRegion="polite">
            <Icon name="check-circle" size={56} color={colors.yes} />
            <Text style={styles.thanks} accessibilityRole="header">
              Thanks! +{earned} points
            </Text>
            <Text style={styles.body}>This venue is now more reliable for the next player.</Text>
            {balance !== null ? <Text style={styles.muted}>Your balance: {balance} points</Text> : null}
            <Button label="Done" onPress={() => router.back()} />
          </View>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  content: { padding: space.xl, gap: space.md },
  kicker: { ...type.label, color: colors.inkMuted },
  venue: { ...type.h1, color: colors.ink, marginTop: -space.sm },
  progressRow: { flexDirection: "row", gap: space.sm, marginTop: space.sm },
  dot: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.line },
  dotOn: { backgroundColor: colors.navy700 },
  qCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.xl, alignItems: "center", gap: space.md },
  qIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.navy100, alignItems: "center", justifyContent: "center" },
  question: { ...type.h2, color: colors.ink, textAlign: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space.md },
  answer: {
    flexBasis: "47%",
    flexGrow: 1,
    minHeight: 64,
    borderRadius: radius.lg,
    backgroundColor: colors.navy700,
    alignItems: "center",
    justifyContent: "center",
    padding: space.md,
  },
  answerUnsure: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.line },
  pressed: { opacity: 0.8 },
  answerText: { ...type.body, fontWeight: "700", color: colors.white, textAlign: "center" },
  answerUnsureText: { color: colors.inkMuted },
  answerPts: { ...type.caption, color: colors.navy100 },
  end: { alignItems: "center", gap: space.md, paddingTop: space.xl },
  thanks: { ...type.title, color: colors.ink, textAlign: "center" },
  body: { ...type.body, color: colors.ink, textAlign: "center" },
  muted: { ...type.small, color: colors.inkMuted },
});
