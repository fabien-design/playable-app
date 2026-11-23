import { Pressable, StyleSheet, Text, View } from "react-native";

import type { PictogramKey } from "@/domain/catalog";
import { confirmationText } from "@/domain/format";
import { defaultFee } from "@/domain/venueFee";
import { cardPictograms, venueSubtitle } from "@/domain/venueText";
import type { VenueView } from "@/data/venues";

import { colors, space, type } from "../tokens";
import { Button } from "./Button";
import { Pictogram } from "./Pictogram";
import { Pill } from "./Pill";

type Props = {
  venue: VenueView;
  /** The active Player's Accessibility profile, shown first among the mini-pictograms. */
  needs: readonly PictogramKey[];
  /** "Join · 6 PM pick-up", or "Start a group". */
  groupLabel: string;
  onOpen: () => void;
  onDirections: () => void;
  onGroup: () => void;
};

/** The venue card shown in the Map's bottom sheet when a pin is tapped. */
export function VenueCard({ venue, needs, groupLabel, onOpen, onDirections, onGroup }: Props) {
  const s = venue.summary;
  // TODO(fee-data): use venue.fee
  const subtitle = venueSubtitle({ ...venue, fee: defaultFee(venue.accessType) }, venue.distanceMi);
  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`${venue.name}. ${subtitle}. ${venue.open.label}`}
        accessibilityHint="Opens the Venue sheet"
        style={styles.body}
      >
        <View style={styles.titleRow}>
          <Text style={styles.name}>{venue.name}</Text>
          {venue.open.open !== null ? <Pill label={venue.open.label} variant={venue.open.open ? "open" : "info"} /> : null}
        </View>
        <Text style={styles.subtitle}>{subtitle}</Text>
        <View style={styles.pictos}>
          {cardPictograms(needs).map((k) => (
            <Pictogram key={k} pictogram={k} state={s.pictograms[k].state} estimated={s.pictograms[k].estimated} size="sm" />
          ))}
        </View>
        <Text style={styles.subtitle}>{confirmationText(s.lastConfirmedDaysAgo, s.playerCount)}</Text>
      </Pressable>
      <View style={styles.buttons}>
        <View style={styles.button}>
          <Button
            label="Directions"
            icon="navigation-variant"
            onPress={onDirections}
            accessibilityLabel={`Directions to ${venue.name}`}
            accessibilityHint="Opens your maps app"
          />
        </View>
        <View style={styles.button}>
          <Button label={groupLabel} variant="secondary" onPress={onGroup} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.md },
  body: { gap: space.sm },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: space.sm },
  name: { ...type.h2, fontSize: 20, lineHeight: 26, fontWeight: "700", color: colors.ink, flexShrink: 1 },
  subtitle: { ...type.small, color: colors.inkMuted },
  pictos: { flexDirection: "row", flexWrap: "wrap", gap: space.md, paddingVertical: space.xs },
  buttons: { flexDirection: "row", gap: space.md },
  button: { flex: 1 },
});
