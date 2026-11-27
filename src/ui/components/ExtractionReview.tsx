import { useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";

import type { VenueExtraction } from "@/ai/extraction";
import { getPictogram, getSport } from "@/domain/catalog";

import { colors, minTouch, radius, space, type } from "../tokens";
import { Button } from "./Button";
import { Icon } from "./Icon";

type Props = {
  extraction: VenueExtraction;
  sourceName: string;
  onConfirm: (e: VenueExtraction) => void;
  onCancel: () => void;
  placements?: ({ lat: number; lng: number; label: string } | null)[];
  onMovePin?: (index: number) => void;
};

const VALUE_WORDS = { yes: "Yes", partial: "Partial", no: "No" } as const;

function fieldLabel(field: string): string {
  return field === "hours" ? "Hours" : getPictogram(field as Parameters<typeof getPictogram>[0]).label;
}

export function ExtractionReview({ extraction, sourceName, onConfirm, onCancel, placements, onMovePin }: Props) {
  const readable = extraction.venues;
  const [excluded, setExcluded] = useState<Set<number>>(new Set());
  const toggleVenue = (i: number) =>
    setExcluded((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  const [off, setOff] = useState<Set<string>>(new Set());
  const toggle = (k: string) =>
    setOff((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });

  if (extraction.venues.length === 0) {
    return (
      <View style={styles.wrap}>
        <Text style={styles.empty}>AI could not read this source</Text>
        <Button label="Cancel" variant="secondary" onPress={onCancel} />
      </View>
    );
  }

  const summary = (v: VenueExtraction["venues"][number]) =>
    [
      v.sports.map((s) => getSport(s).label).join(", "),
      v.indoor === undefined ? "" : v.indoor ? "Indoor" : "Outdoor",
      v.accessType ? { public: "Public", booking: "Booking", members: "Members only" }[v.accessType] : "",
    ]
      .filter(Boolean)
      .join(" · ");

  const included = readable.filter((_, i) => !excluded.has(i)).length;

  const confirm = () => {
    if (included === 0) return;
    onConfirm({
      venues: readable
        .map((v, vi) => ({ v, vi }))
        .filter(({ vi }) => !excluded.has(vi))
        .map(({ v, vi }) => ({ ...v, facts: v.facts.filter((_, fi) => !off.has(`${vi}:${fi}`)) })),
    });
  };

  const confirmLabel = `Add ${included} ${included === 1 ? "Venue" : "Venues"} to map`;

  return (
    <View style={styles.wrap}>
      <Text style={styles.source}>{`Read by AI from ${sourceName}`}</Text>
      <Text style={styles.note}>AI facts are estimates until Players confirm them.</Text>
      {readable.map((v, vi) => (
        <View key={vi} style={styles.venue}>
          <View style={styles.includeRow}>
            <Text style={[styles.name, styles.includeName]}>{v.name}</Text>
            <Pressable
              onPress={() => toggleVenue(vi)}
              accessibilityRole="switch"
              accessibilityLabel={`Include ${v.name}`}
              accessibilityState={{ checked: !excluded.has(vi) }}
              style={styles.includeSwitch}
            >
              <Switch value={!excluded.has(vi)} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" />
            </Pressable>
          </View>
          {placements ? (
            <>
              <Text style={styles.note}>{placements[vi] ? `Placed at: ${placements[vi]!.label}` : "Not placed yet"}</Text>
              <Pressable
                onPress={() => onMovePin?.(vi)}
                accessibilityRole="button"
                accessibilityLabel={`Move pin for ${v.name}`}
                style={styles.move}
              >
                <Icon name="map-marker-radius" size={20} color={colors.navy700} />
                <Text style={styles.moveText}>Move pin</Text>
              </Pressable>
            </>
          ) : null}
          {v.facts.length === 0 && summary(v) ? <Text style={styles.note}>{summary(v)}</Text> : null}
          {v.facts.length === 0 ? <Text style={styles.note}>AI read this page but found no accessibility facts on it</Text> : null}
          {v.facts.map((f, fi) => {
            const k = `${vi}:${fi}`;
            const on = !off.has(k);
            const label = fieldLabel(f.field);
            const word = VALUE_WORDS[f.value];
            return (
              <Pressable
                key={k}
                onPress={() => toggle(k)}
                accessibilityRole="switch"
                accessibilityLabel={`${label}: ${word}`}
                accessibilityState={{ checked: on }}
                style={[styles.fact, !on && styles.factOff]}
              >
                <Icon name={on ? "checkbox-marked" : "checkbox-blank-outline"} size={24} color={colors.navy700} />
                <View style={styles.factBody}>
                  <View style={styles.row}>
                    <Text style={styles.factLabel}>{label}</Text>
                    <Text style={styles.value}>{word}</Text>
                    <Text style={styles.pct}>{`${Math.round(f.confidence * 100)}%`}</Text>
                  </View>
                  <Text style={styles.quote}>{`“${f.quote}”`}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
      <Button label={confirmLabel} accessibilityLabel={confirmLabel} onPress={confirm} disabled={included === 0} />
      <Button label="Cancel" variant="secondary" onPress={onCancel} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  empty: { ...type.h2, color: colors.ink },
  source: { ...type.small, color: colors.inkMuted },
  note: { ...type.small, color: colors.inkMuted },
  venue: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.md, gap: space.sm, borderWidth: 1, borderColor: colors.line },
  includeRow: { flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: minTouch },
  includeName: { flex: 1 },
  includeSwitch: { minHeight: minTouch, minWidth: minTouch, alignItems: "center", justifyContent: "center" },
  name: { ...type.h2, color: colors.ink },
  fact: { flexDirection: "row", alignItems: "flex-start", gap: space.sm, minHeight: minTouch, paddingVertical: space.xs },
  move: { flexDirection: "row", alignItems: "center", gap: space.xs, minHeight: minTouch, alignSelf: "flex-start" },
  moveText: { ...type.small, fontWeight: "600", color: colors.navy700 },
  factOff: { opacity: 0.5 },
  factBody: { flex: 1, gap: 2 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm },
  factLabel: { ...type.small, fontWeight: "600", color: colors.ink },
  value: { ...type.small, color: colors.navy700 },
  pct: { ...type.small, color: colors.inkMuted },
  quote: { ...type.small, color: colors.inkMuted, fontStyle: "italic" },
});
