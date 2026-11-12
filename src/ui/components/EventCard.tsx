import { StyleSheet, Text, View } from "react-native";

import type { EventView } from "@/data/groups";
import { formatMiles } from "@/domain/distance";
import { dayTimeLabel, foundOnlineLabel } from "@/domain/groups";

import { colors, space, type } from "../tokens";
import { Button } from "./Button";
import { Card } from "./Card";
import { Icon } from "./Icon";
import { Pill } from "./Pill";

type Props = { event: EventView; now: Date; onOpenSource: () => void; onMakeGroup: () => void; hideVenue?: boolean };

/** An Event found online: sign-up happens with the organization, not in the app. */
export function EventCard({ event: e, now, onOpenSource, onMakeGroup, hideVenue = false }: Props) {
  return (
    <Card style={styles.card}>
      <Pill label={foundOnlineLabel(e.foundAt, now)} variant="info" />
      <View style={styles.titleRow}>
        <Text style={styles.title} accessibilityRole="header">
          {e.title}
        </Text>
        {e.adaptive ? (
          <View style={styles.adaptive} accessible accessibilityLabel="Adaptive sport">
            <Icon name="wheelchair-accessibility" size={16} color={colors.yes} />
          </View>
        ) : null}
      </View>
      {hideVenue ? null : (
        <View style={styles.line}>
          <Icon name="map-marker-outline" size={16} color={colors.inkMuted} />
          <Text style={styles.muted}>
            {e.venue.name} · {formatMiles(e.distanceMi)}
          </Text>
        </View>
      )}
      <View style={styles.line}>
        <Icon name="clock-outline" size={16} color={colors.navy700} />
        <Text style={styles.when}>{dayTimeLabel(e.startsAt, now)}</Text>
      </View>
      <Text style={styles.muted}>
        By {e.organizerName} · Source: {e.sourceName}
      </Text>
      {e.beginnerFriendly ? <Pill label="Beginners welcome" variant="beginner" /> : null}
      <View style={styles.buttons}>
        <View style={styles.button}>
          <Button label="Open source" icon="open-in-new" onPress={onOpenSource} accessibilityLabel={`Open the source of ${e.title}`} accessibilityHint="Opens the web page where the AI found it" />
        </View>
        <View style={styles.button}>
          <Button label="Make it a group" variant="secondary" onPress={onMakeGroup} accessibilityLabel={`Make ${e.title} a Group`} />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.xs + 2 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  title: { ...type.h2, color: colors.ink, flex: 1 },
  adaptive: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: colors.yes, alignItems: "center", justifyContent: "center" },
  line: { flexDirection: "row", alignItems: "center", gap: space.xs },
  muted: { ...type.small, color: colors.inkMuted },
  when: { ...type.body, fontWeight: "700", color: colors.ink },
  buttons: { flexDirection: "row", flexWrap: "wrap", gap: space.sm, marginTop: space.xs },
  button: { flexGrow: 1 },
});
