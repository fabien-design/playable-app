import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { usePlayerLocation } from "@/data/location";
import { useNow, useVenueView } from "@/data/venues";
import { getSport, PICTOGRAM_KEYS, type PictogramKey } from "@/domain/catalog";
import { hoursToday } from "@/domain/hours";
import { accessPills } from "@/domain/venueText";
import { Button } from "@/ui/components/Button";
import { ConfidenceBar } from "@/ui/components/ConfidenceBar";
import { Icon } from "@/ui/components/Icon";
import { Pictogram } from "@/ui/components/Pictogram";
import { PictogramDetailSheet } from "@/ui/components/PictogramDetailSheet";
import { Pill } from "@/ui/components/Pill";
import { StateLegend } from "@/ui/components/StateLegend";
import { VenueIllustration } from "@/ui/components/VenueIllustration";
import { colors, minTouch, radius, space, type } from "@/ui/tokens";

const HEADER_HEIGHT = 240;

export default function VenueSheetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const location = usePlayerLocation();
  const venue = useVenueView(id, location.origin);
  const now = useNow();
  const [detail, setDetail] = useState<PictogramKey | null>(null);
  const [saved, setSaved] = useState(false);

  if (!venue) {
    return (
      <View style={styles.missing}>
        <Stack.Screen options={{ headerShown: false }} />
        <Text style={styles.body}>Loading Venue…</Text>
      </View>
    );
  }

  const s = venue.summary;
  const soon = (what: string) => Alert.alert(what, "This arrives in a later version of the demo.");

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={{ paddingBottom: space.xxl + insets.bottom }}>
        <VenueIllustration kind={venue.illustration} height={HEADER_HEIGHT + insets.top} />

        <View style={styles.sheet}>
          <Text style={styles.name} accessibilityRole="header">
            {venue.name}
          </Text>

          <View style={styles.pills}>
            {venue.sports.map((k) => (
              <Pill key={k} label={getSport(k).label} />
            ))}
            {accessPills(venue.accessType).map((label) => (
              <Pill key={label} label={label} />
            ))}
            {venue.open.open !== null ? <Pill label={venue.open.label} variant={venue.open.open ? "open" : "info"} /> : null}
          </View>

          <View style={styles.facts}>
            <Fact label="Hours" value={hoursToday(venue.schedule, now)} />
            <Fact label="Surface" value={venue.surfaceLabel ?? "Not known"} />
            {venue.sportFact ? <Fact label={venue.sportFact.label} value={venue.sportFact.value} last /> : null}
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.h2} accessibilityRole="header">
              Accessibility
            </Text>
            <StateLegend />
          </View>

          <View style={styles.grid}>
            {PICTOGRAM_KEYS.map((k) => (
              <View key={k} style={styles.cell}>
                <Pictogram
                  pictogram={k}
                  state={s.pictograms[k].state}
                  estimated={s.pictograms[k].estimated}
                  onPress={() => setDetail(k)}
                />
              </View>
            ))}
          </View>

          <ConfidenceBar segments={s.segments} lastConfirmedDaysAgo={s.lastConfirmedDaysAgo} playerCount={s.playerCount} />

          <View style={styles.buttons}>
            <View style={styles.button}>
              <Button label="I played here" onPress={() => soon("I played here")} />
            </View>
            <View style={styles.button}>
              <Button label="Report a problem" variant="secondary" onPress={() => soon("Report a problem")} />
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Header buttons float over the illustration. */}
      <View style={[styles.headerButtons, { top: insets.top + space.sm }]} pointerEvents="box-none">
        <RoundButton icon="chevron-left" label="Back" onPress={() => router.back()} />
        <View style={styles.headerRight}>
          <RoundButton
            icon={saved ? "bookmark" : "bookmark-outline"}
            label={saved ? "Remove from saved" : "Save Venue"}
            onPress={() => setSaved((x) => !x)}
          />
          <RoundButton
            icon="share-variant"
            label="Share Venue"
            onPress={() => Share.share({ message: `${venue.name} on Playable (demo)` })}
          />
        </View>
      </View>

      <PictogramDetailSheet
        pictogram={detail}
        status={detail ? s.pictograms[detail] : null}
        now={now}
        onClose={() => setDetail(null)}
      />
    </View>
  );
}

function Fact({ label, value, last = false }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.fact, !last && styles.factDivider]} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  );
}

function RoundButton({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.round}>
      <Icon name={icon} size={22} color={colors.white} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  missing: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.canvas },
  sheet: {
    marginTop: -radius.xl,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: space.xl,
    gap: space.lg,
  },
  name: { ...type.h1, color: colors.ink },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  facts: {
    flexDirection: "row",
    flexWrap: "wrap",
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.line,
    paddingVertical: space.md,
    rowGap: space.md,
  },
  fact: { flexGrow: 1, flexBasis: 90, paddingHorizontal: space.sm, gap: 2 },
  factDivider: { borderRightWidth: 1, borderColor: colors.line },
  factLabel: { ...type.label, color: colors.inkMuted },
  factValue: { ...type.body, fontWeight: "600", color: colors.ink },
  sectionHeader: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: space.sm },
  h2: { ...type.h2, color: colors.ink },
  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: space.lg },
  cell: { width: "25%", alignItems: "center", paddingHorizontal: 2 },
  buttons: { flexDirection: "row", gap: space.md },
  button: { flex: 1 },
  body: { ...type.body, color: colors.inkMuted },
  headerButtons: { position: "absolute", left: space.lg, right: space.lg, flexDirection: "row", justifyContent: "space-between" },
  headerRight: { flexDirection: "row", gap: space.sm },
  round: {
    width: minTouch,
    height: minTouch,
    borderRadius: minTouch / 2,
    backgroundColor: "rgba(255, 255, 255, 0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
});
