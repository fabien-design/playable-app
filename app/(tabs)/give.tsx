import { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { giveFive, useCharities, useSponsors, useDonatedOnPhoneUsd, useDonations, useLedger, type Donation } from "@/data/give";
import { useActivePlayer } from "@/data/hooks";
import { useNow } from "@/data/venues";
import { canGive, remainingUsd, SPONSOR_FUNDS_MESSAGE } from "@/domain/donation";
import { dayTimeLabel } from "@/domain/groups";
import { COMMUNITY_DONATED_BASE_USD, DONATION, donationProgress, goalsProgress, POINTS } from "@/domain/points";
import { Button } from "@/ui/components/Button";
import { SponsorFunds } from "@/ui/components/SponsorFunds";
import { AdBanner } from "@/ui/ads/AdBanner";
import { Card } from "@/ui/components/Card";
import { Icon } from "@/ui/components/Icon";
import { colors, radius, space, type } from "@/ui/tokens";

export default function GiveScreen() {
  const player = useActivePlayer();
  const charities = useCharities();
  const [charityId, setCharityId] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Donation | null>(null);
  const history = useDonations(player?.id ?? null);
  const ledger = useLedger(player?.id ?? null);
  const donatedOnPhone = useDonatedOnPhoneUsd();
  const now = useNow();
  const sponsors = useSponsors();
  const goals = goalsProgress(ledger, now);

  const balance = player?.points ?? 0;
  const progress = donationProgress(balance);
  const charity = charities.find((c) => c.id === charityId) ?? null;
  const receiptCharity = receipt ? charities.find((c) => c.id === receipt.charityId) : null;

  const can = canGive(balance, sponsors);
  const fundsPaused = !can.ok && can.reason === "sponsorFunds";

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

        <Card style={styles.goals}>
          <Text style={styles.h2} accessibilityRole="header">
            Goals
          </Text>
          <Goal icon="map-marker-check-outline" label="Today: 1 Check-in" done={goals.daily.done} target={goals.daily.target} />
          <Goal icon="comment-question-outline" label="This month: 10 answers" done={goals.monthly.done} target={goals.monthly.target} />
        </Card>

        <AdBanner />

        {receipt ? (
          <Card style={styles.receipt}>
            <Icon name="heart" size={28} color={colors.no} />
            <Text style={styles.h2} accessibilityRole="header">
              Thank you!
            </Text>
            <Text style={styles.body}>
              ${receipt.amountUsd} for {receiptCharity?.name ?? "the charity"}.
            </Text>
            <Text style={styles.body}>Funded by {receipt.sponsorName}. Sport Near Me never pays out money to Players.</Text>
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

        <SponsorFunds sponsors={sponsors.map((x) => ({ name: x.name, remainingUsd: remainingUsd(x) }))} paused={fundsPaused} />

        <Button
          label={`Give $${DONATION.usd} (${DONATION.points} points)`}
          onPress={give}
          disabled={!progress.canGive || fundsPaused || !charity}
          accessibilityHint={fundsPaused ? SPONSOR_FUNDS_MESSAGE : !progress.canGive ? `Needs ${DONATION.points} points` : !charity ? "Choose a charity first" : undefined}
        />

        <Card style={styles.goals}>
          <Text style={styles.h2} accessibilityRole="header">
            Your Donations
          </Text>
          {history.length === 0 ? <Text style={styles.small}>No Donation yet.</Text> : null}
          {history.map((d) => (
            <Text key={d.id} style={styles.body}>
              ${d.amountUsd} · {charities.find((c) => c.id === d.charityId)?.name ?? "Charity"} · {dayTimeLabel(d.createdAt, new Date())} · funded by {d.sponsorName}
            </Text>
          ))}
          <Text style={styles.small}>
            You gave ${history.reduce((s, d) => s + d.amountUsd, 0)} · The community gave ${COMMUNITY_DONATED_BASE_USD + donatedOnPhone} (demo number)
          </Text>
        </Card>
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
  goals: { gap: space.sm },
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

function Goal({ icon, label, done, target }: { icon: string; label: string; done: number; target: number }) {
  const complete = done >= target;
  return (
    <View style={goalStyles.row} accessible accessibilityLabel={`${label}: ${done} of ${target}${complete ? ", done" : ""}`}>
      <Icon name={complete ? "check-circle" : icon} size={22} color={complete ? colors.yes : colors.navy700} />
      <Text style={goalStyles.label}>{label}</Text>
      <Text style={[goalStyles.count, complete && { color: colors.yesText }]}>
        {done} / {target}
      </Text>
    </View>
  );
}

const goalStyles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 32 },
  label: { ...type.body, color: colors.ink, flex: 1 },
  count: { ...type.body, fontWeight: "700", color: colors.inkMuted },
});
