import { useState } from "react";
import { Alert, Linking, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { addVenueLink, moveVenuePin, removeVenueSuggestion, useVenueSuggestions } from "@/data/venueSuggestions";
import { googleListingUrl } from "@/domain/venueSuggestions";

import { colors, minTouch, radius, space, type } from "../tokens";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { PinPicker } from "./PinPicker";

type Props = {
  venue: { id: string; name: string; city: string; lat: number; lng: number; movedByPlayer: boolean };
  playerId: string | null;
};

/** "Photos & reviews on Google", the links Players added, "Add a link" and "Move the pin". */
export function VenueLinks({ venue, playerId }: Props) {
  const suggestions = useVenueSuggestions(venue.id);
  const links = suggestions.filter((s) => s.kind === "link" && s.url);
  const [adding, setAdding] = useState(false);
  const [url, setUrl] = useState("");
  const [moving, setMoving] = useState(false);

  const open = (u: string) => Linking.openURL(u).catch(() => Alert.alert("Can't open this link", u));

  const save = () => {
    if (!playerId) return;
    const r = addVenueLink(venue.id, playerId, url);
    if (!r.ok) return Alert.alert("Check the link", r.error);
    setUrl("");
    setAdding(false);
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.h2} accessibilityRole="header">
        Photos and links
      </Text>

      <Pressable
        onPress={() => open(googleListingUrl(venue))}
        accessibilityRole="link"
        accessibilityLabel={`Photos and reviews of ${venue.name} on Google Maps`}
        accessibilityHint="Opens Google Maps"
        style={styles.google}
      >
        <Icon name="image-multiple-outline" size={22} color={colors.navy700} />
        <View style={styles.flex}>
          <Text style={styles.linkTitle}>Photos & reviews on Google</Text>
          <Text style={styles.small}>Opens the place on Google Maps</Text>
        </View>
        <Icon name="open-in-new" size={18} color={colors.navy700} />
      </Pressable>

      {links.map((l) => (
        <View key={l.id} style={styles.row}>
          <Pressable onPress={() => open(l.url as string)} accessibilityRole="link" accessibilityLabel={`${l.label ?? l.url}, added by a Player`} style={styles.linkPress}>
            <Icon name="link-variant" size={20} color={colors.navy700} />
            <View style={styles.flex}>
              <Text style={styles.linkTitle} numberOfLines={1}>
                {l.label ?? l.url}
              </Text>
              <Text style={styles.small}>{l.playerId === playerId ? "Added by you" : "Added by a Player"}</Text>
            </View>
          </Pressable>
          {l.playerId === playerId ? (
            <Pressable onPress={() => removeVenueSuggestion(l.id)} accessibilityRole="button" accessibilityLabel={`Remove the link ${l.label ?? ""}`} style={styles.iconBtn}>
              <Icon name="close" size={18} color={colors.inkMuted} />
            </Pressable>
          ) : null}
        </View>
      ))}

      {adding ? (
        <View style={styles.form}>
          <TextInput
            value={url}
            onChangeText={setUrl}
            placeholder="Club page, booking page, city page…"
            placeholderTextColor={colors.inkMuted}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            accessibilityLabel="Link for this Venue"
            style={styles.input}
            onSubmitEditing={save}
            autoFocus
          />
          <View style={styles.formButtons}>
            <View style={styles.flex}>
              <Button label="Add link" onPress={save} />
            </View>
            <View style={styles.flex}>
              <Button label="Cancel" variant="secondary" onPress={() => setAdding(false)} />
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.formButtons}>
          <View style={styles.flex}>
            <Button label="Add a link" icon="link-plus" variant="secondary" onPress={() => setAdding(true)} accessibilityLabel={`Add a link for ${venue.name}`} />
          </View>
          <View style={styles.flex}>
            <Button label="Move the pin" icon="map-marker-radius-outline" variant="secondary" onPress={() => setMoving(true)} accessibilityLabel={`Move the pin of ${venue.name}`} accessibilityHint="Place the pin exactly on the Venue" />
          </View>
        </View>
      )}
      {venue.movedByPlayer ? (
        <View style={styles.moved} accessible accessibilityLabel="Pin moved by a Player">
          <Icon name="map-marker-check-outline" size={16} color={colors.yes} />
          <Text style={styles.small}>Pin moved by a Player</Text>
        </View>
      ) : null}

      <PinPicker
        visible={moving}
        venueName={venue.name}
        initial={{ lat: venue.lat, lng: venue.lng }}
        onCancel={() => setMoving(false)}
        onConfirm={(spot) => {
          setMoving(false);
          if (!playerId) return;
          const r = moveVenuePin(venue.id, playerId, { lat: venue.lat, lng: venue.lng }, spot);
          if (!r.ok) Alert.alert("Pin not moved", r.error);
          else Alert.alert("Thanks!", "The pin is moved on your Map.");
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  h2: { ...type.h2, color: colors.ink },
  flex: { flex: 1 },
  google: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: colors.navy100, minHeight: minTouch },
  row: { flexDirection: "row", alignItems: "center", gap: space.sm, borderBottomWidth: 1, borderColor: colors.line },
  linkPress: { flex: 1, flexDirection: "row", alignItems: "center", gap: space.md, minHeight: minTouch, paddingVertical: space.xs },
  linkTitle: { ...type.body, fontWeight: "600", color: colors.navy700 },
  small: { ...type.small, color: colors.inkMuted },
  iconBtn: { width: minTouch, height: minTouch, alignItems: "center", justifyContent: "center" },
  form: { gap: space.sm },
  input: { ...type.body, color: colors.ink, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingHorizontal: space.md, minHeight: minTouch },
  formButtons: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  moved: { flexDirection: "row", alignItems: "center", gap: space.xs },
});
