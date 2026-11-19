import { Link, router } from "expo-router";
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { resetDemo } from "@/data/demo";
import { useActivePlayer, useDemoCounts } from "@/data/hooks";
import { usePremium } from "@/data/premium";
import { usePlayerLocation } from "@/data/location";
import { getLastMapCenter } from "@/data/mapCenter";
import { PERSONA_IDS, setActivePlayer, setFavoriteSports, setNeeds, setPlace } from "@/data/players";
import { PICTOGRAMS, SPORTS } from "@/domain/catalog";
import { nearestPlaceName } from "@/domain/search";
import { Button } from "@/ui/components/Button";
import { Card } from "@/ui/components/Card";
import { Chip } from "@/ui/components/Chip";
import { Icon } from "@/ui/components/Icon";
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
  const location = usePlayerLocation();
  const { isPremium } = usePremium();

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

        <Pressable
          onPress={() => router.push("/premium")}
          accessibilityRole="button"
          accessibilityLabel={`Premium: ${isPremium ? "Premium (demo)" : "Free"}. Opens Premium.`}
        >
          <Card style={styles.premiumRow}>
            <Icon name="star-outline" size={22} color={colors.navy700} />
            <Text style={styles.toggleText}>Premium</Text>
            <Text style={styles.body}>{isPremium ? "Premium (demo)" : "Free"}</Text>
            <Icon name="chevron-right" size={22} color={colors.inkMuted} />
          </Card>
        </Pressable>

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

        {player ? (
          <>
            <Card style={styles.card}>
              <Text style={styles.h2} accessibilityRole="header">
                Accessibility profile
              </Text>
              <Text style={styles.small}>Optional. Used only to rank Venues for you, never shared.</Text>
              {PICTOGRAMS.map((p) => {
                const on = player.needs.includes(p.key);
                return (
                  <View key={p.key} style={styles.toggle}>
                    <Icon name={p.icon} size={22} color={on ? colors.navy700 : colors.inkMuted} />
                    <Text style={styles.toggleText}>{p.label}</Text>
                    <Switch
                      value={on}
                      onValueChange={(v) => setNeeds(player.id, v ? [...player.needs, p.key] : player.needs.filter((k) => k !== p.key))}
                      accessibilityLabel={`${p.label} matters to me`}
                      trackColor={{ true: colors.navy700, false: colors.line }}
                    />
                  </View>
                );
              })}
            </Card>

            <Card style={styles.card}>
              <Text style={styles.h2} accessibilityRole="header">
                Favorite sports
              </Text>
              <View style={styles.wrap}>
                {SPORTS.map((s) => {
                  const on = player.favoriteSports.includes(s.key);
                  return (
                    <Chip
                      key={s.key}
                      label={s.label}
                      icon={s.icon}
                      selected={on}
                      onPress={() =>
                        setFavoriteSports(player.id, on ? player.favoriteSports.filter((k) => k !== s.key) : [...player.favoriteSports, s.key])
                      }
                    />
                  );
                })}
              </View>
            </Card>

            <Card style={styles.card}>
              <Text style={styles.h2} accessibilityRole="header">
                Home and Work
              </Text>
              <Text style={styles.small}>Used by “near home” and “near work” searches. Stays on this phone.</Text>
              {(["home", "work"] as const).map((place) => {
                const lat = place === "home" ? player.homeLat : player.workLat;
                const lng = place === "home" ? player.homeLng : player.workLng;
                const label = place === "home" ? "Home" : "Work";
                return (
                  <View key={place} style={styles.place}>
                    <Text style={styles.body}>
                      {label}: {lat != null && lng != null ? `near ${nearestPlaceName({ lat, lng })}` : "not set"}
                    </Text>
                    <View style={styles.wrap}>
                      {location.usingDevice ? (
                        <Chip label="Use my location" icon="crosshairs-gps" onPress={() => setPlace(player.id, place, location.origin)} accessibilityLabel={`Set ${label} to my location`} />
                      ) : null}
                      <Chip label="Use map center" icon="map-marker-outline" onPress={() => setPlace(player.id, place, getLastMapCenter())} accessibilityLabel={`Set ${label} to the map center`} />
                    </View>
                  </View>
                );
              })}
            </Card>
          </>
        ) : null}

        <Card style={styles.card}>
          <Text style={styles.h2} accessibilityRole="header">
            Demo data
          </Text>
          <Text style={styles.small}>
            {counts.venues} Venues and {counts.groups} Groups on this phone. Everything stays on the phone: nothing is shared with other Players.
          </Text>
          <Button label="Reset demo" variant="secondary" icon="restore" onPress={confirmReset} accessibilityHint="Wipes this phone's demo data and restores the original" />
        </Card>

        <Card style={styles.card}>
          <Text style={styles.h2} accessibilityRole="header">
            About
          </Text>
          <Text style={styles.body}>Playable · Terrains pour tous. A smart sports map for Massachusetts: where to play, who to play with, and whether the Venue is really accessible.</Text>
          <Text style={styles.small}>Demo data: fictional Venues, Players, charities and Sponsors. Real partners are still to be signed.</Text>
          <Text style={styles.small}>Map data © OpenStreetMap contributors will be credited here once real Venue data is used.</Text>
          <Text style={styles.small}>AI search: your sentence only, without personal data, is sent to Google Gemini.</Text>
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
  toggle: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: minTouch },
  toggleText: { ...type.body, color: colors.ink, flex: 1 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  premiumRow: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: minTouch },
  place: { gap: space.sm, paddingVertical: space.xs },
});
