// Modal: Report a problem. Creates a Correction, which lowers that fact's Confidence. No Points.
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { submitCorrection } from "@/data/corrections";
import { useActivePlayer } from "@/data/hooks";
import { usePlayerLocation } from "@/data/location";
import { useVenueView } from "@/data/venues";
import { PICTOGRAM_KEYS, type ObservationValue, type PictogramKey } from "@/domain/catalog";
import { NOTE_MAX, type CorrectionKind } from "@/domain/corrections";
import { Button } from "@/ui/components/Button";
import { Icon } from "@/ui/components/Icon";
import { Pictogram } from "@/ui/components/Pictogram";
import { colors, minTouch, radius, space, type } from "@/ui/tokens";

const REASONS: { kind: CorrectionKind; label: string; icon: string }[] = [
  { kind: "hours", label: "Wrong hours", icon: "clock-alert-outline" },
  { kind: "accessibility", label: "Wrong accessibility info", icon: "wheelchair-accessibility" },
  { kind: "outdated", label: "Out of date / Venue closed or gone", icon: "store-off-outline" },
];

const STATES: { value: ObservationValue; label: string }[] = [
  { value: "yes", label: "Yes" },
  { value: "partial", label: "Partly" },
  { value: "no", label: "No" },
];

export default function CorrectionScreen() {
  const { venueId } = useLocalSearchParams<{ venueId: string }>();
  const insets = useSafeAreaInsets();
  const player = useActivePlayer();
  const location = usePlayerLocation();
  const venue = useVenueView(venueId, location.origin);
  const [kind, setKind] = useState<CorrectionKind | null>(null);
  const [field, setField] = useState<PictogramKey | null>(null);
  const [value, setValue] = useState<ObservationValue | null>(null);
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<string[]>([]);

  if (!venue) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: "Report a problem" }} />
        <Text style={styles.muted}>Loading…</Text>
      </View>
    );
  }

  const submit = () => {
    if (!player || !kind) return;
    const r = submitCorrection(player.id, venue.id, { kind, field: field ?? undefined, proposedValue: value ?? undefined, note });
    if (!r.ok) return setErrors(r.errors);
    Alert.alert("Thanks for the report", "This fact is now marked as less certain for the next player.");
    router.back();
  };

  return (
    <>
      <Stack.Screen options={{ title: "Report a problem" }} />
      <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: space.xxl + insets.bottom }]} keyboardShouldPersistTaps="handled">
        <Text style={styles.venue} accessibilityRole="header">
          {venue.name}
        </Text>
        <Text style={styles.label}>What is wrong?</Text>
        {REASONS.map((r) => {
          const on = r.kind === kind;
          return (
            <Pressable
              key={r.kind}
              onPress={() => {
                setKind(r.kind);
                setErrors([]);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={r.label}
              style={[styles.option, on && styles.optionOn]}
            >
              <Icon name={r.icon} size={22} color={on ? colors.navy700 : colors.inkMuted} />
              <Text style={styles.optionText}>{r.label}</Text>
              <Icon name={on ? "radiobox-marked" : "radiobox-blank"} size={22} color={on ? colors.navy700 : colors.inkMuted} />
            </Pressable>
          );
        })}

        {kind === "accessibility" ? (
          <>
            <Text style={styles.label}>Which one?</Text>
            <View style={styles.grid}>
              {PICTOGRAM_KEYS.map((k) => (
                <View key={k} style={[styles.cell, field === k && styles.cellOn]}>
                  <Pictogram
                    pictogram={k}
                    state={venue.summary.pictograms[k].state}
                    estimated={venue.summary.pictograms[k].estimated}
                    onPress={() => setField(k)}
                  />
                </View>
              ))}
            </View>
            {field ? (
              <>
                <Text style={styles.label}>What is it really?</Text>
                <View style={styles.row}>
                  {STATES.map((s) => (
                    <Pressable
                      key={s.value}
                      onPress={() => setValue(s.value)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: value === s.value }}
                      accessibilityLabel={s.label}
                      style={[styles.stateBtn, value === s.value && styles.stateBtnOn]}
                    >
                      <Text style={[styles.stateText, value === s.value && styles.stateTextOn]}>{s.label}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : null}
          </>
        ) : null}

        {kind === "hours" || kind === "outdated" ? (
          <>
            <Text style={styles.label}>Details (optional)</Text>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder={kind === "hours" ? "e.g. closes at 8 PM on weekdays" : "e.g. the courts were removed"}
              placeholderTextColor={colors.inkMuted}
              maxLength={NOTE_MAX}
              multiline
              style={styles.input}
              accessibilityLabel="Details, optional"
            />
          </>
        ) : null}

        {errors.length > 0 ? (
          <View style={styles.errors} accessibilityLiveRegion="assertive">
            {errors.map((e) => (
              <Text key={e} style={styles.error}>
                {e}
              </Text>
            ))}
          </View>
        ) : null}

        <Button label="Send report" onPress={submit} disabled={!kind} />
        <Text style={styles.muted}>Reports earn no points. They make the fact less certain until players confirm it again.</Text>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  content: { padding: space.xl, gap: space.md },
  venue: { ...type.h1, color: colors.ink },
  label: { ...type.label, color: colors.inkMuted, marginTop: space.sm },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    minHeight: minTouch + 8,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    borderWidth: 1.5,
    borderColor: colors.line,
  },
  optionOn: { borderColor: colors.navy700, backgroundColor: colors.navy100 },
  optionText: { ...type.body, color: colors.ink, flex: 1 },
  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: space.md, backgroundColor: colors.surface, borderRadius: radius.lg, paddingVertical: space.md },
  cell: { width: "25%", alignItems: "center", borderRadius: radius.md, paddingVertical: 4 },
  cellOn: { backgroundColor: colors.navy100 },
  row: { flexDirection: "row", gap: space.sm },
  stateBtn: { flex: 1, minHeight: minTouch + 4, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.navy700, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface },
  stateBtnOn: { backgroundColor: colors.navy700 },
  stateText: { ...type.body, fontWeight: "600", color: colors.navy700 },
  stateTextOn: { color: colors.white },
  input: { ...type.body, color: colors.ink, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: space.md, minHeight: 80, textAlignVertical: "top" },
  errors: { backgroundColor: colors.noBg, borderRadius: radius.md, padding: space.md, gap: 4 },
  error: { ...type.small, color: colors.noText },
  muted: { ...type.small, color: colors.inkMuted },
});
