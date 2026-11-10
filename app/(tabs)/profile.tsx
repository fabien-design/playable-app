import { Link } from "expo-router";
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { resetDemo } from "@/data/demo";
import { useActivePlayer, useDemoCounts } from "@/data/hooks";
import { PERSONA_IDS, setActivePlayer } from "@/data/players";
import { Button } from "@/ui/components/Button";
import { Card } from "@/ui/components/Card";
import { SegmentedControl } from "@/ui/components/SegmentedControl";
import { colors, minTouch, space, type } from "@/ui/tokens";

const [ALEX, MAYA] = PERSONA_IDS;
const PERSONAS = [
  { value: ALEX, label: "Alex" },
  { value: MAYA, label: "Maya" },
] as const;

export default function ProfileScreen() {
  const player = useActivePlayer();
  const counts = useDemoCounts();

  const confirmReset = () =>
    Alert.alert("Reset demo?", "This wipes every Check-in, Group, Correction and Donation on this phone and restores the demo data.", [
      { text: "Keep my data", style: "cancel" },
      {
        text: "Reset demo",
        style: "destructive",
        onPress: () => {
          resetDemo();
          Alert.alert("Demo reset", "Alex is back with 460 points and the original Groups.");
        },
      },
    ]);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title} accessibilityRole="header">
          Profile
        </Text>

        <Card style={styles.card}>
          <Text style={styles.h2} accessibilityRole="header">
            Demo persona
          </Text>
          <Text style={styles.small}>Every screen follows the persona: same search, different ranking.</Text>
          <SegmentedControl options={PERSONAS} value={player?.id === MAYA ? MAYA : ALEX} onChange={setActivePlayer} />
          {player ? (
            <Text style={styles.body}>
              {player.name} · {player.points} points
              {player.needs.length ? ` · ${player.needs.length} accessibility needs` : " · no Accessibility profile"}
            </Text>
          ) : null}
        </Card>

        <Card style={styles.card}>
          <Text style={styles.h2} accessibilityRole="header">
            Demo data
          </Text>
          {/* Temporary debug line (Slice 0): proves the seed is in the database. */}
          <Text style={styles.small} accessibilityLabel="Demo database contents">
            {`${counts.venues} venues · ${counts.groups} groups · ${player?.name ?? "…"} · ${player?.points ?? 0} points`}
          </Text>
          <Button label="Reset demo" variant="secondary" icon="restore" onPress={confirmReset} accessibilityHint="Wipes this phone's demo data and restores the original" />
        </Card>

        {__DEV__ ? (
          <View>
            <Link href="/dev/ai-log" style={styles.link} accessibilityRole="link" accessibilityLabel="Open the AI log">
              Dev: AI log
            </Link>
            <Link href="/dev/components" style={styles.link} accessibilityRole="link" accessibilityLabel="Open the dev components screen">
              Dev: components screen
            </Link>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xxl },
  title: { ...type.title, color: colors.ink },
  card: { gap: space.sm },
  h2: { ...type.h2, color: colors.ink },
  body: { ...type.body, color: colors.ink },
  small: { ...type.small, color: colors.inkMuted },
  link: { ...type.body, color: colors.navy700, fontWeight: "600", minHeight: minTouch, paddingVertical: 11 },
});
