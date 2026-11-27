import { Pressable, StyleSheet, Text, View } from "react-native";

import { nyParts } from "@/domain/time";

import { colors, space, type } from "../tokens";
import { Icon } from "./Icon";

type Item = {
  source: "player" | "manager" | "osm" | "city" | "ai" | "demo" | "correction";
  value: "yes" | "partial" | "no";
  observedAt: string;
  sourceName?: string | null;
  sourceUrl?: string | null;
  quote?: string | null;
};

type Props = { items: Item[]; now: Date; onOpenSource: (url: string) => void };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const VALUE: Record<Item["value"], { text: string; icon: string }> = {
  yes: { text: "Yes", icon: "check-circle-outline" },
  partial: { text: "Partial", icon: "minus-circle-outline" },
  no: { text: "No", icon: "close-circle-outline" },
};

function dateText(iso: string): string {
  const p = nyParts(new Date(iso));
  return `${MONTHS[p.month - 1]} ${p.day}, ${p.year}`;
}

function title(i: Item): string {
  const d = dateText(i.observedAt);
  switch (i.source) {
    case "ai":
      return `AI read ${i.sourceName ?? "a web page"} · ${d}`;
    case "player":
    case "manager":
      return `Confirmed by a player · ${d}`;
    case "correction":
      return `Reported by a player · ${d}`;
    case "demo":
      return "Demo estimate (not real data)";
    case "osm":
      return `OpenStreetMap · ${d}`;
    case "city":
      return `City data · ${d}`;
  }
}

/** Where a field's status comes from: one row per observation, newest first. */
export function EvidenceList({ items, onOpenSource }: Props) {
  if (items.length === 0) return <Text style={styles.empty}>No information yet</Text>;
  return (
    <View style={styles.list}>
      {items.map((i, idx) => {
        const v = VALUE[i.value];
        return (
          <View key={`${i.observedAt}-${idx}`} style={styles.row}>
            <View style={styles.valueRow}>
              <Icon name={v.icon} size={18} color={colors.ink} />
              <Text style={styles.value}>{v.text}</Text>
            </View>
            <Text style={styles.title}>{title(i)}</Text>
            {i.source === "ai" && i.quote ? <Text style={styles.quote}>{`“${i.quote}”`}</Text> : null}
            {i.source === "ai" && i.sourceUrl ? (
              <Pressable
                onPress={() => onOpenSource(i.sourceUrl as string)}
                accessibilityRole="button"
                accessibilityLabel={`Open source: ${i.sourceName ?? "web page"}`}
                style={styles.link}
              >
                <Icon name="open-in-new" size={16} color={colors.ink} />
                <Text style={styles.linkText}>Open source</Text>
              </Pressable>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.md },
  row: { gap: 2 },
  valueRow: { flexDirection: "row", alignItems: "center", gap: space.xs },
  value: { ...type.small, fontWeight: "700", color: colors.ink },
  title: { ...type.small, color: colors.inkMuted },
  quote: { ...type.small, fontStyle: "italic", color: colors.ink },
  link: { flexDirection: "row", alignItems: "center", gap: space.xs, minHeight: 44, alignSelf: "flex-start" },
  linkText: { ...type.small, fontWeight: "600", color: colors.ink, textDecorationLine: "underline" },
  empty: { ...type.small, color: colors.inkMuted },
});
