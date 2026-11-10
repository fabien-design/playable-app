import { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { giveFive, useCharities, type Donation } from "@/data/give";
import { useActivePlayer } from "@/data/hooks";
import { DONATION, donationProgress, POINTS } from "@/domain/points";
import { Button } from "@/ui/components/Button";
import { Card } from "@/ui/components/Card";
import { Icon } from "@/ui/components/Icon";
import { colors, radius, space, type } from "@/ui/tokens";

export default function GiveScreen() {
  const player = useActivePlayer();
  const charities = useCharities();
  const [charityId, setCharityId] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Donation | null>(null);

  const balance = player?.points ?? 0;
  const progress = donationProgress(balance);
  const charity = charities.find((c) => c.id === charityId) ?? null;
  const receiptCharity = receipt ? charities.find((c) => c.id === receipt.charityId) : null;

  const give = () => {
    if (!player || !charity) return;
    Alert.alert(`Give $${DONATION.usd} to ${charity.name}?`, `This uses ${DONATION.points} of your ${balance} points. A Sponsor pays the $${DONATION.usd}.`, [
      { text: "Not now", style: "cancel" },
      {
        text: `Give $${DONATION.usd}`,
        onPress: () => {
          const r = giveFive(player.id, charity.id);
          if (!r.ok) Alert.alert("Can't give yet", r.error);
          else {
            setReceipt(r.donation);
            setCharityId(null);
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title} accessibilityRole="header">
          Give
        </Text>
        <Text style={styles.subtitle}>Turn your points into a Donation, paid by a Sponsor</Text>

        <Card style={styles.balance}>
          <View style={styles.balanceRow}>
            <Icon name="star" size={28} color={colors.points} />
            <Text style={styles.points} accessibilityLabel={`${balance} points`}>
              {balance}
            </Text>
            <Text style={styles.muted}>points</Text>
          </View>
          <View
            style={styles.bar}
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={`${progress.current} of ${progress.target} points toward a $${DONATION.usd} Donation`}
          >
            <View style={[styles.barFill, { width: `${(progress.current / progress.target) * 100}%` }]} />
          </View>
          <Text style={styles.muted}>
            {progress.canGive ? `You can give $${DONATION.usd} now` : `${progress.current} / ${progress.target} to your next $${DONATION.usd}`}
          </Text>
          <Text style={styles.small}>
            Earn points: Check-in +{POINTS.checkin} · each answer +{POINTS.answer}
          </Text>
        </Card>

        {receipt ? (
          <Card style={styles.receipt}>
            <Icon name="heart" size={28} color={colors.no} />
            <Text style={styles.h2} accessibilityRole="header">
              Thank you!
            </Text>
            <Text style={styles.body}>
              ${receipt.amountUsd} for {receiptCharity?.name ?? "the charity"}.
            </Text>
            <Text style={styles.body}>Funded by {receipt.sponsorName}. Playable never pays out money to Players.</Text>
            <Button label="Close receipt" variant="secondary" onPress={() => setReceipt(null)} />
          </Card>
        ) : null}

        <Text style={styles.h2} accessibilityRole="header">
          Choose a charity
        </Text>
        <Text style={styles.small}>Example partners: real partners to be signed.</Text>
        {charities.map((c) => {
          const on = c.id === charityId;
          return (
            <Pressable
              key={c.id}
              onPress={() => setCharityId(c.id)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${c.name}, ${c.cause}. ${c.description}`}
              style={[styles.charity, on && styles.charityOn]}
            >
              <Icon name={on ? "radiobox-marked" : "radiobox-blank"} size={22} color={on ? colors.navy700 : colors.inkMuted} />
              <View style={styles.charityText}>
                <Text style={styles.charityName}>{c.name}</Text>
                <Text style={styles.small}>{c.cause}</Text>
                <Text style={styles.body}>{c.description}</Text>
              </View>
            </Pressable>
          );
        })}

        <Button
          label={`Give $${DONATION.usd} (${DONATION.points} points)`}
          onPress={give}
          disabled={!progress.canGive || !charity}
          accessibilityHint={!progress.canGive ? `Needs ${DONATION.points} points` : !charity ? "Choose a charity first" : undefined}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xxl },
  title: { ...type.title, color: colors.ink },
  subtitle: { ...type.body, color: colors.inkMuted, marginTop: -space.sm },
  balance: { gap: space.sm },
  balanceRow: { flexDirection: "row", alignItems: "baseline", gap: space.sm },
  points: { ...type.title, fontSize: 40, lineHeight: 46, color: colors.ink },
  bar: { height: 10, borderRadius: radius.pill, backgroundColor: colors.line, overflow: "hidden" },
  barFill: { height: "100%", backgroundColor: colors.points },
  receipt: { gap: space.sm, alignItems: "flex-start", borderWidth: 1.5, borderColor: colors.yes },
  h2: { ...type.h2, color: colors.ink, marginTop: space.sm },
  body: { ...type.body, color: colors.ink },
  small: { ...type.small, color: colors.inkMuted },
  muted: { ...type.body, color: colors.inkMuted },
  charity: {
    flexDirection: "row",
    gap: space.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.lg,
    borderWidth: 1.5,
    borderColor: colors.line,
  },
  charityOn: { borderColor: colors.navy700, backgroundColor: colors.navy100 },
  charityText: { flex: 1, gap: 2 },
  charityName: { ...type.body, fontWeight: "700", color: colors.ink },
});
