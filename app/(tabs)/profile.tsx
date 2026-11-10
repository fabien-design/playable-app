import { Link } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";

import { useActivePlayer, useDemoCounts } from "@/data/hooks";
import { PERSONA_IDS, setActivePlayer } from "@/data/players";
import { ScreenPlaceholder } from "@/ui/components/ScreenPlaceholder";
import { colors, minTouch, type } from "@/ui/tokens";

export default function ProfileScreen() {
  const player = useActivePlayer();
  const counts = useDemoCounts();
  const [ALEX, MAYA] = PERSONA_IDS;
  const isMaya = player?.id === MAYA;

  return (
    <ScreenPlaceholder title="Profile" subtitle="Coming in Slice 6">
      {/* Temporary debug line (Slice 0): proves the seed is in the database. */}
      <Text style={styles.debug} accessibilityLabel="Demo database contents">
        {`${counts.venues} venues · ${counts.groups} groups · ${player?.name ?? "…"} · ${player?.points ?? 0} points`}
      </Text>
      {__DEV__ ? (
        <>
          {/* Temporary until the real persona switch (Slice 6). */}
          <Pressable
            onPress={() => setActivePlayer(isMaya ? ALEX : MAYA)}
            accessibilityRole="button"
            accessibilityLabel={`Dev: switch persona to ${isMaya ? "Alex" : "Maya"}`}
            style={styles.devButton}
          >
            <Text style={styles.link}>{`Dev: switch persona to ${isMaya ? "Alex" : "Maya"}`}</Text>
          </Pressable>
          <Link href="/dev/ai-log" style={styles.link} accessibilityRole="link" accessibilityLabel="Open the AI log">
            Dev: AI log
          </Link>
          <Link href="/dev/components" style={styles.link} accessibilityRole="link" accessibilityLabel="Open the dev components screen">
            Dev: components screen
          </Link>
        </>
      ) : null}
    </ScreenPlaceholder>
  );
}

const styles = StyleSheet.create({
  debug: { ...type.body, color: colors.ink, marginTop: 8 },
  devButton: { minHeight: minTouch, justifyContent: "center" },
  link: { ...type.body, color: colors.navy700, fontWeight: "600", minHeight: minTouch, paddingVertical: 11 },
});
