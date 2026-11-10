import BottomSheet, { BottomSheetView } from "@gorhom/bottom-sheet";
import { router } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import MapView, { Marker, PROVIDER_DEFAULT, PROVIDER_GOOGLE } from "react-native-maps";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useActivePlayer } from "@/data/hooks";
import { usePlayerLocation } from "@/data/location";
import { useTodayGroup, useVenueViews, type VenueView } from "@/data/venues";
import { getSport } from "@/domain/catalog";
import { groupButtonLabel } from "@/domain/venueText";
import { Chip } from "@/ui/components/Chip";
import { Icon } from "@/ui/components/Icon";
import { VenueCard } from "@/ui/components/VenueCard";
import { VenuePin } from "@/ui/components/VenuePin";
import { mapStyle } from "@/ui/mapStyle";
import { openDirections } from "@/ui/openDirections";
import { colors, minTouch, radius, shadow, space, type } from "@/ui/tokens";

type ChipKey = "basketball" | "accessible" | "lit" | "openNow";

const CHIPS: { key: ChipKey; label: string; icon: string; iconColor?: string }[] = [
  { key: "basketball", label: "Basketball", icon: "basketball" },
  { key: "accessible", label: "Accessible", icon: "wheelchair-accessibility", iconColor: colors.yes },
  { key: "lit", label: "Lit", icon: "lightbulb-outline", iconColor: colors.accent },
  { key: "openNow", label: "Open now", icon: "clock-outline" },
];

const PITCH = 50;

// Local filters until the AI search arrives (slice 2). "Accessible" only counts Player-confirmed Yes.
function passes(v: VenueView, on: Record<ChipKey, boolean>): boolean {
  if (on.basketball && !v.sports.includes("basketball")) return false;
  if (on.accessible && !v.accessible) return false;
  if (on.lit && !v.lit) return false;
  if (on.openNow && v.open.open !== true) return false;
  return true;
}

export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);
  const sheetRef = useRef<BottomSheet>(null);
  const location = usePlayerLocation();
  const player = useActivePlayer();
  const venues = useVenueViews(location.origin);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [on, setOn] = useState<Record<ChipKey, boolean>>({ basketball: false, accessible: false, lit: false, openNow: false });

  const visible = useMemo(() => venues.filter((v) => passes(v, on)), [venues, on]);
  const selected = venues.find((v) => v.id === selectedId) ?? null;
  const todayGroup = useTodayGroup(selectedId);

  // Once the Player's position is known (and in the Boston area), fly there.
  useEffect(() => {
    if (!location.usingDevice) return;
    mapRef.current?.animateCamera(
      { center: { latitude: location.origin.lat, longitude: location.origin.lng }, pitch: PITCH },
      { duration: 800 },
    );
  }, [location.usingDevice, location.origin]);

  const select = (v: VenueView) => {
    setSelectedId(v.id);
    mapRef.current?.animateCamera({ center: { latitude: v.lat, longitude: v.lng }, pitch: PITCH }, { duration: 500 });
    sheetRef.current?.snapToIndex(0);
  };

  return (
    <View style={styles.screen}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        provider={Platform.OS === "android" ? PROVIDER_GOOGLE : PROVIDER_DEFAULT}
        customMapStyle={Platform.OS === "android" ? mapStyle : undefined}
        initialCamera={{
          center: { latitude: location.origin.lat, longitude: location.origin.lng },
          pitch: PITCH,
          heading: 0,
          zoom: 15,
          altitude: 1200,
        }}
        showsBuildings
        showsUserLocation={location.usingDevice}
        showsMyLocationButton={false}
        showsPointsOfInterests={false}
        showsCompass={false}
        pitchEnabled
        rotateEnabled
        toolbarEnabled={false}
        mapPadding={{ top: insets.top + 120, right: 0, bottom: 0, left: 0 }}
      >
        {visible.map((v) => (
          <VenueMarker
            key={`${v.id}-${v.id === selectedId}-${v.accessible}`}
            venue={v}
            selected={v.id === selectedId}
            onPress={() => select(v)}
          />
        ))}
      </MapView>

      {/* Search bar and chips float over the map. */}
      <View style={[styles.top, { paddingTop: insets.top + space.sm }]} pointerEvents="box-none">
        <View
          style={styles.search}
          accessible
          accessibilityRole="search"
          accessibilityLabel="Search, coming soon"
          accessibilityHint="AI search arrives in the next version"
        >
          <Icon name="magnify" size={22} color={colors.inkMuted} />
          <Text style={styles.searchText} numberOfLines={1}>
            Ask: lit court open after 8 pm…
          </Text>
          <View style={styles.wand}>
            <Icon name="magic-staff" size={18} color={colors.white} />
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {CHIPS.map((c) => (
            <Chip
              key={c.key}
              label={c.label}
              icon={c.icon}
              iconColor={c.iconColor}
              selected={on[c.key]}
              onPress={() => setOn((s) => ({ ...s, [c.key]: !s[c.key] }))}
              accessibilityLabel={`Filter: ${c.label}`}
            />
          ))}
        </ScrollView>
        {visible.length === 0 ? (
          <View style={styles.empty} accessibilityLiveRegion="polite">
            <Text style={styles.emptyText}>No Venues match these filters</Text>
          </View>
        ) : null}
      </View>

      <BottomSheet
        ref={sheetRef}
        index={-1}
        enablePanDownToClose
        onClose={() => setSelectedId(null)}
        backgroundStyle={styles.sheetBg}
        handleIndicatorStyle={styles.handle}
      >
        <BottomSheetView>
          {selected ? (
            <VenueCard
              venue={selected}
              needs={player?.needs ?? []}
              groupLabel={groupButtonLabel(todayGroup)}
              onOpen={() => router.push({ pathname: "/venue/[id]", params: { id: selected.id } })}
              onDirections={() => openDirections(selected)}
              onGroup={() => Alert.alert("Groups", "Joining and starting Groups arrive in a later version of the demo.")}
            />
          ) : null}
        </BottomSheetView>
      </BottomSheet>
    </View>
  );
}

/** A Venue pin. Android snapshots custom markers, so it tracks view changes only briefly after mount. */
function VenueMarker({ venue, selected, onPress }: { venue: VenueView; selected: boolean; onPress: () => void }) {
  const [tracks, setTracks] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setTracks(false), 800);
    return () => clearTimeout(t);
  }, []);
  const sport = venue.sports[0];
  return (
    <Marker
      coordinate={{ latitude: venue.lat, longitude: venue.lng }}
      onPress={onPress}
      tracksViewChanges={tracks}
      anchor={{ x: 0.5, y: 0.5 }}
      zIndex={selected ? 10 : 1}
      accessibilityLabel={`${venue.name}, ${getSport(sport).label}${venue.accessible ? ", accessible for you" : ""}`}
    >
      <VenuePin sport={sport} accessible={venue.accessible} selected={selected} />
    </Marker>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  top: { position: "absolute", left: 0, right: 0, top: 0, gap: space.md },
  search: {
    marginHorizontal: space.lg,
    minHeight: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: space.lg,
    paddingRight: 6,
    gap: space.sm,
    ...shadow.card,
  },
  searchText: { ...type.body, color: colors.inkMuted, flex: 1 },
  wand: {
    width: minTouch - 4,
    height: minTouch - 4,
    borderRadius: (minTouch - 4) / 2,
    backgroundColor: colors.navy700,
    alignItems: "center",
    justifyContent: "center",
  },
  chips: { paddingHorizontal: space.lg, gap: space.sm, paddingVertical: space.xs },
  empty: {
    alignSelf: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    ...shadow.card,
  },
  emptyText: { ...type.small, color: colors.ink },
  sheetBg: { borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl },
  handle: { backgroundColor: colors.line, width: 40 },
});
