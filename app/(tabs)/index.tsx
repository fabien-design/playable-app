import { FilterDrawer } from "@/ui/components/FilterDrawer";
import BottomSheet, { BottomSheetScrollView, BottomSheetView } from "@gorhom/bottom-sheet";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Keyboard, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { PlacePin } from "@/ui/components/PlacePin";
import MapView, { Marker, PROVIDER_DEFAULT, PROVIDER_GOOGLE, type Region } from "react-native-maps";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useActivePlayer } from "@/data/hooks";
import { usePlayerLocation } from "@/data/location";
import { setLastMapCenter } from "@/data/mapCenter";
import { EXAMPLE_SEARCHES, parseSearch, type ParsedSearch } from "@/data/search";
import { useGroupViews } from "@/data/groups";
import { useSponsors } from "@/data/give";
import { useVoiceSearch } from "@/data/voice";
import { usePremium } from "@/data/premium";
import { useFeaturedFor, useSponsoredCard } from "@/data/sponsored";
import { useUpcomingGroupsByVenue, useVenueViews, type VenueView } from "@/data/venues";
import { applyAdvancedFilters, countActive, EMPTY_ADVANCED_FILTERS, type AdvancedFilters } from "@/domain/advancedFilters";
import { getSport, type PictogramKey } from "@/domain/catalog";
import { applyPictogramFilter, pictogramFilterCount } from "@/domain/pictogramFilters";
import { requiredNeeds } from "@/domain/confidence";
import { composeResults } from "@/domain/sponsored";
import type { LatLng } from "@/domain/distance";
import { rankVenues, type RankedResult } from "@/domain/ranking";
import { filtersToChips, hasAnyFilter, resolveOrigin, type SearchFilters } from "@/domain/search";
import { inTab } from "@/domain/groups";
import { groupButtonLabel } from "@/domain/venueText";
import { AdvancedFilterSheet } from "@/ui/components/AdvancedFilterSheet";
import { Chip } from "@/ui/components/Chip";
import { applyPriceFilter, priceFilterCount, type PriceFilter } from "@/domain/venueFee";
import { PriceFilterRow } from "@/ui/components/PriceFilterRow";
import { PictogramFilterGrid } from "@/ui/components/PictogramFilterGrid";
import { Icon } from "@/ui/components/Icon";
import { ResultRow } from "@/ui/components/ResultRow";
import { ResultsList } from "@/ui/components/ResultsList";
import { SponsoredCard } from "@/ui/components/SponsoredCard";
import { SearchBar } from "@/ui/components/SearchBar";
import { VenueCard } from "@/ui/components/VenueCard";
import { VenuePin } from "@/ui/components/VenuePin";
import { mapStyle } from "@/ui/mapStyle";
import { openDirections } from "@/ui/openDirections";
import { colors, minTouch, radius, shadow, space, type } from "@/ui/tokens";
import { useGroupActions } from "@/ui/useGroupActions";

type ChipKey = "basketball" | "accessible" | "lit" | "openNow";

const QUICK_CHIPS: { key: ChipKey; label: string; icon: string; iconColor?: string }[] = [
  { key: "basketball", label: "Basketball", icon: "basketball" },
  { key: "accessible", label: "Accessible", icon: "wheelchair-accessibility", iconColor: colors.yes },
  { key: "lit", label: "Lit", icon: "lightbulb-outline", iconColor: colors.accent },
  { key: "openNow", label: "Open now", icon: "clock-outline" },
];

const PITCH = 50;
const RESULT_SNAPS = [150, "50%", "88%"];

// Quick chips (no search running). "Accessible" only counts Player-confirmed Yes (ADR-0005).
function passesQuick(v: VenueView, on: Record<ChipKey, boolean>): boolean {
  if (on.basketball && !v.sports.includes("basketball")) return false;
  if (on.accessible && !v.accessible) return false;
  if (on.lit && !v.lit) return false;
  if (on.openNow && v.open.open !== true) return false;
  return true;
}

type Search = { sentence: string; parser: ParsedSearch["parser"]; filters: SearchFilters; mapCenter: LatLng };

export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);
  const cardRef = useRef<BottomSheet>(null);
  const resultsRef = useRef<BottomSheet>(null);
  const location = usePlayerLocation();
  const player = useActivePlayer();
  const groupsByVenue = useUpcomingGroupsByVenue();

  const [mapCenter, setMapCenter] = useState<LatLng>(location.origin);
  const [text, setText] = useState("");
  const voice = useVoiceSearch();
  const [focused, setFocused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState<Search | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [quick, setQuick] = useState<Record<ChipKey, boolean>>({ basketball: false, accessible: false, lit: false, openNow: false });

  const homeLat = player?.homeLat ?? null;
  const homeLng = player?.homeLng ?? null;
  const workLat = player?.workLat ?? null;
  const workLng = player?.workLng ?? null;
  const originInfo = useMemo(() => {
    if (!search) return { origin: location.origin };
    const home = homeLat !== null && homeLng !== null ? { lat: homeLat, lng: homeLng } : null;
    const work = workLat !== null && workLng !== null ? { lat: workLat, lng: workLng } : null;
    // The map center is the one captured when the search ran, not the live one.
    return resolveOrigin({ filters: search.filters, device: location.origin, mapCenter: search.mapCenter, home, work });
  }, [search, location.origin, homeLat, homeLng, workLat, workLng]);

  const venues = useVenueViews(originInfo.origin);
  const results: RankedResult[] = useMemo(() => {
    if (!search) return [];
    const rankable = venues.map((v) => ({ ...v, groups: groupsByVenue.get(v.id) ?? [] }));
    return rankVenues(rankable, search.filters, { origin: originInfo.origin, needs: player?.needs ?? [], now: new Date() });
  }, [search, venues, groupsByVenue, originInfo.origin, player?.needs]);
  const { isPremium } = usePremium();
  const [advanced, setAdvanced] = useState<AdvancedFilters>(EMPTY_ADVANCED_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [pictoKeys, setPictoKeys] = useState<PictogramKey[]>([]);
  const [price, setPrice] = useState<PriceFilter>("any");
  const sponsors = useSponsors();
  const effectiveAdvanced = isPremium ? advanced : EMPTY_ADVANCED_FILTERS;
  // Premium only; ranked order is kept, results that fail a filter are dropped.
  const visibleResults = useMemo(() => {
    const ok = new Set(
      applyPriceFilter(
        applyPictogramFilter(
          applyAdvancedFilters(
            venues.map((v) => ({ ...v, pictograms: v.summary.pictograms })),
            effectiveAdvanced,
            requiredNeeds(player?.needs ?? []),
          ),
          pictoKeys,
        ),
        price,
      ).map((v) => v.id),
    );
    return results.filter((r) => ok.has(r.venueId)).map((r) => ({ id: r.venueId, ...r }));
  }, [results, venues, effectiveAdvanced, pictoKeys, price, player?.needs]);
  const featuredListing = useFeaturedFor(visibleResults.map((r) => r.id));
  const featuredItem = featuredListing ? (visibleResults.find((r) => r.id === featuredListing.venueId) ?? null) : null;
  const adCard = useSponsoredCard(search?.filters.sports[0] ?? null);
  const adSponsor = adCard ? (sponsors.find((x) => x.id === adCard.sponsorId)?.name ?? null) : null;
  const composed = useMemo(
    () => composeResults(visibleResults, featuredItem, adCard && adSponsor ? { ...adCard, sponsorName: adSponsor } : null, isPremium),
    [visibleResults, featuredItem, adCard, adSponsor, isPremium],
  );
  const rankById = useMemo(() => new Map(visibleResults.map((r) => [r.venueId, r.rank])), [visibleResults]);
  const venueById = useMemo(() => new Map(venues.map((v) => [v.id, v])), [venues]);

  // Premium advanced filters also narrow the map before any search.
  const advancedOk = useMemo(
    () =>
      new Set(
        applyPriceFilter(
          applyPictogramFilter(
            applyAdvancedFilters(
              venues.map((v) => ({ ...v, pictograms: v.summary.pictograms })),
              effectiveAdvanced,
              requiredNeeds(player?.needs ?? []),
            ),
            pictoKeys,
          ),
          price,
        ).map((v) => v.id),
      ),
    [venues, effectiveAdvanced, pictoKeys, price, player?.needs],
  );
  // The selected Venue always stays on the map, even if a chip or filter would hide it.
  const shown = search ? venues : venues.filter((v) => v.id === selectedId || (passesQuick(v, quick) && advancedOk.has(v.id)));
  const filterCount = pictogramFilterCount(pictoKeys) + priceFilterCount(price) + countActive(effectiveAdvanced);
  const selected = selectedId ? (venueById.get(selectedId) ?? null) : null;
  const venueGroups = useGroupViews(location.origin, player?.id ?? null, { venueId: selectedId ?? "" });
  const todayGroup = venueGroups.find((g) => inTab(g, "today", new Date())) ?? null;
  const actions = useGroupActions(player?.id ?? null);
  const onCardGroup = (v: VenueView) => {
    if (!todayGroup || todayGroup.button === "closed") {
      if (v.accessType === "members") Alert.alert("Members only", "Groups can only be started at public or bookable Venues.");
      else actions.startGroupAt(v.id);
    } else if (todayGroup.button === "join" || todayGroup.button === "waitlist") actions.join(todayGroup);
    else router.push({ pathname: "/venue/[id]", params: { id: v.id } });
  };

  // Once the Player's position is known (and in the Boston area), fly there.
  useEffect(() => {
    if (!location.usingDevice) return;
    mapRef.current?.animateCamera({ center: { latitude: location.origin.lat, longitude: location.origin.lng }, pitch: PITCH }, { duration: 800 });
  }, [location.usingDevice, location.origin]);

  // Show the results sheet while a search is on, and fly to the top result.
  const topId = results[0]?.venueId;
  useEffect(() => {
    if (!search) {
      resultsRef.current?.close();
      return;
    }
    resultsRef.current?.snapToIndex(1);
    const top = topId ? venueById.get(topId) : null;
    if (top) mapRef.current?.animateCamera({ center: { latitude: top.lat, longitude: top.lng }, pitch: PITCH, zoom: 13.5, altitude: 3500 }, { duration: 700 });
    // Only when a new search starts or its top result changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, topId]);

  const runSearch = async (sentence: string) => {
    const s = sentence.trim();
    if (!s) return;
    Keyboard.dismiss();
    setText(s);
    setFocused(false);
    setLoading(true);
    setSelectedId(null);
    cardRef.current?.close();
    const parsed = await parseSearch(s);
    setLoading(false);
    if (!hasAnyFilter(parsed.filters)) {
      // Off-topic ("crepe recipe") or nothing understood: don't pretend to have results.
      setSearch(null);
      setHint("That doesn't look like a sports search. Try “lit tennis court near me”.");
      return;
    }
    setHint(null);
    setSearch({ sentence: s, mapCenter, ...parsed });
  };

  const clearSearch = () => {
    setHint(null);
    setText("");
    setSearch(null);
    setSelectedId(null);
    cardRef.current?.close();
  };

  const removeChip = (remove: (f: SearchFilters) => SearchFilters) => {
    if (!search) return;
    const next = remove(search.filters);
    if (!hasAnyFilter(next)) clearSearch();
    else setSearch({ ...search, filters: next });
  };

  const select = (v: VenueView) => {
    setSelectedId(v.id);
    mapRef.current?.animateCamera({ center: { latitude: v.lat, longitude: v.lng }, pitch: PITCH }, { duration: 500 });
    cardRef.current?.snapToIndex(0);
  };

  // "Show on map" from elsewhere (a Group card): /?focus=<venueId> selects that Venue and flies there.
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  useEffect(() => {
    if (!focus) return;
    const v = venueById.get(focus);
    if (!v) return;
    // Deferred: the Map tab may still be coming into view.
    const t = setTimeout(() => {
      setSearch(null);
      setText("");
      setHint(null);
      select(v);
      router.setParams({ focus: undefined });
    }, 50);
    return () => clearTimeout(t);
    // Runs when a new focus arrives (or once its Venue has loaded).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, venueById]);

  const onRegion = (r: Region) => {
    const c = { lat: r.latitude, lng: r.longitude };
    setMapCenter(c);
    setLastMapCenter(c);
  };
  const chips = search ? filtersToChips(search.filters) : [];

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
        onRegionChangeComplete={onRegion}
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
        {homeLat !== null && homeLng !== null ? (
          <Marker coordinate={{ latitude: homeLat, longitude: homeLng }} tracksViewChanges={false} anchor={{ x: 0.5, y: 0.5 }} zIndex={0} accessibilityLabel="Your Home">
            <PlacePin kind="home" />
          </Marker>
        ) : null}
        {workLat !== null && workLng !== null ? (
          <Marker coordinate={{ latitude: workLat, longitude: workLng }} tracksViewChanges={false} anchor={{ x: 0.5, y: 0.5 }} zIndex={0} accessibilityLabel="Your Work">
            <PlacePin kind="work" />
          </Marker>
        ) : null}
        {shown.map((v) => {
          const rank = rankById.get(v.id);
          const dimmed = search !== null && rank === undefined;
          return (
            <VenueMarker
              key={`${v.id}-${v.id === selectedId}-${v.accessible}-${rank ?? "x"}-${dimmed}`}
              venue={v}
              selected={v.id === selectedId}
              rank={rank}
              dimmed={dimmed}
              onPress={() => select(v)}
            />
          );
        })}
      </MapView>

      {/* Search bar and chips float over the map. */}
      <View style={[styles.top, { paddingTop: insets.top + space.sm }]} pointerEvents="box-none">
        <SearchBar
          voiceState={voice.state}
          voiceError={voice.error}
          onMicPress={async () => {
            if (voice.state === "recording") {
              const s = await voice.stop();
              if (s) {
                setText(s);
                runSearch(s);
              }
            } else if (voice.state !== "transcribing") {
              await voice.start();
            }
          }}
          value={text}
          onChangeText={(t) => {
            setText(t);
            setHint(null);
          }}
          onSubmit={() => runSearch(text)}
          onClear={clearSearch}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          loading={loading}
        />


        {focused && text.length === 0 ? (
          <View style={styles.examples}>
            <Text style={styles.examplesTitle}>Try</Text>
            {EXAMPLE_SEARCHES.map((s) => (
              <Pressable
                key={s}
                onPress={() => runSearch(s)}
                accessibilityRole="button"
                accessibilityLabel={`Search: ${s}`}
                style={({ pressed }) => [styles.example, pressed && { opacity: 0.6 }]}
              >
                <Icon name="magic-staff" size={16} color={colors.navy700} />
                <Text style={styles.exampleText}>{s}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
          <Chip
            label={`Filters (${filterCount})`}
            icon="filter-variant"
            selected={filterCount > 0}
            onPress={() => setFiltersOpen(true)}
            accessibilityLabel={
              `Filters, ${filterCount} active`
            }
          />
          {search
            ? chips.map((c) => (
                <Chip
                  key={c.id}
                  label={`${c.label}  ✕`}
                  icon={c.icon}
                  selected
                  onPress={() => removeChip(c.remove)}
                  accessibilityLabel={`Remove filter: ${c.label}`}
                />
              ))
            : QUICK_CHIPS.map((c) => (
                <Chip
                  key={c.key}
                  label={c.label}
                  icon={c.icon}
                  iconColor={c.iconColor}
                  selected={quick[c.key]}
                  onPress={() => setQuick((s) => ({ ...s, [c.key]: !s[c.key] }))}
                  accessibilityLabel={`Filter: ${c.label}`}
                />
              ))}
        </ScrollView>

        {search ? (
          <View style={styles.understood} accessibilityLiveRegion="polite">
            <View style={styles.understoodPill}>
              <Icon name={search.parser === "ai" ? "robot-outline" : "wifi-off"} size={14} color={colors.navy700} />
              <Text style={styles.understoodText}>{search.parser === "ai" ? "Understood by AI" : "Understood offline"}</Text>
            </View>
            {originInfo.note ? (
              <View style={styles.understoodPill}>
                <Icon name="information-outline" size={14} color={colors.partialText} />
                <Text style={[styles.understoodText, { color: colors.partialText }]}>{originInfo.note}</Text>
              </View>
            ) : null}
          </View>
        ) : hint ? (
          <View style={styles.understood} accessibilityLiveRegion="polite">
            <View style={styles.understoodPill}>
              <Icon name="information-outline" size={14} color={colors.navy700} />
              <Text style={styles.understoodText}>{hint}</Text>
            </View>
          </View>
        ) : shown.length === 0 ? (
          <View style={styles.understood} accessibilityLiveRegion="polite">
            <View style={styles.understoodPill}>
              <Text style={styles.understoodText}>No Venues match these filters</Text>
            </View>
          </View>
        ) : null}
      </View>

      <BottomSheet
        ref={resultsRef}
        index={-1}
        snapPoints={RESULT_SNAPS}
        enableDynamicSizing={false}
        backgroundStyle={styles.sheetBg}
        handleIndicatorStyle={styles.handle}
      >
        <View style={styles.resultsHeader}>
          <Text style={styles.resultsTitle} accessibilityRole="header">
            {visibleResults.length === 0 ? "No results" : `${visibleResults.length} ${visibleResults.length === 1 ? "result" : "results"}`}
          </Text>
          <Pressable onPress={() => setFiltersOpen(true)} accessibilityRole="button" accessibilityLabel={`Filters, ${filterCount} active`} style={styles.clearBtn}>
            <Text style={styles.clearText}>{`Filters (${filterCount})`}</Text>
          </Pressable>
          <Pressable onPress={clearSearch} accessibilityRole="button" accessibilityLabel="Clear search" style={styles.clearBtn}>
            <Text style={styles.clearText}>Clear</Text>
          </Pressable>
        </View>
        <BottomSheetScrollView contentContainerStyle={styles.resultsList}>
          {visibleResults.length === 0 ? (
            <Text style={styles.emptyText}>No Venue meets every requirement. Remove a filter above to see more.</Text>
          ) : (
            <ResultsList
              items={composed}
              renderResult={(r, rank) => {
                const v = venueById.get(r.venueId);
                return v ? <ResultRow result={{ ...r, rank }} name={v.name} onPress={() => select(v)} /> : null;
              }}
              renderFeatured={(r) => {
                const v = venueById.get(r.venueId);
                return v ? <ResultRow result={r} name={v.name} onPress={() => select(v)} /> : null;
              }}
              renderAd={(c) => <SponsoredCard title={c.title} body={c.body} sponsorName={c.sponsorName} />}
            />
          )}
        </BottomSheetScrollView>
      </BottomSheet>


      <BottomSheet
        ref={cardRef}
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
              groupLabel={groupButtonLabel(todayGroup, todayGroup?.button)}
              onOpen={() => router.push({ pathname: "/venue/[id]", params: { id: selected.id } })}
              onDirections={() => openDirections(selected)}
              onGroup={() => onCardGroup(selected)}
            />
          ) : null}
        </BottomSheetView>
      </BottomSheet>

      <FilterDrawer open={filtersOpen} onClose={() => setFiltersOpen(false)} bottomInset={insets.bottom + 64}>
        <PictogramFilterGrid
          value={pictoKeys}
          onChange={setPictoKeys}
          isPremium={isPremium}
          onLockedPress={() => {
            setFiltersOpen(false);
            router.push("/premium");
          }}
        />
        <PriceFilterRow value={price} onChange={setPrice} />
        <AdvancedFilterSheet
          filters={advanced}
          onChange={setAdvanced}
          isPremium={isPremium}
          onLockedPress={() => {
            setFiltersOpen(false);
            router.push("/premium");
          }}
        />
      </FilterDrawer>
    </View>
  );
}

type MarkerProps = { venue: VenueView; selected: boolean; rank?: number; dimmed: boolean; onPress: () => void };

/** A Venue pin. Android snapshots custom markers, so it tracks view changes only briefly after mount. */
function VenueMarker({ venue, selected, rank, dimmed, onPress }: MarkerProps) {
  const [tracks, setTracks] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setTracks(false), 800);
    return () => clearTimeout(t);
  }, []);
  const sport = venue.sports[0];
  const label = [venue.name, getSport(sport).label, rank ? `result ${rank}` : null, dimmed ? "not a match" : null, venue.accessible ? "accessible for you" : null, venue.fee === "paid" ? "paid" : null]
    .filter(Boolean)
    .join(", ");
  return (
    <Marker
      coordinate={{ latitude: venue.lat, longitude: venue.lng }}
      onPress={onPress}
      tracksViewChanges={tracks}
      anchor={{ x: 0.5, y: 0.5 }}
      zIndex={selected ? 100 : rank ? 50 - rank : dimmed ? 0 : 1}
      accessibilityLabel={label}
    >
      <VenuePin sport={sport} accessible={venue.accessible} selected={selected} rank={rank} dimmed={dimmed} paid={venue.fee === "paid"} />
    </Marker>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  top: { position: "absolute", left: 0, right: 0, top: 0, gap: space.sm },
  examples: { marginHorizontal: space.lg, backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.md, gap: 2, ...shadow.card },
  examplesTitle: { ...type.label, color: colors.inkMuted, marginBottom: space.xs },
  example: { flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: minTouch },
  exampleText: { ...type.small, color: colors.ink, flex: 1 },
  chips: { paddingHorizontal: space.lg, gap: space.sm, paddingVertical: space.xs },
  understood: { paddingHorizontal: space.lg, flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  understoodPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: 4,
    ...shadow.card,
  },
  understoodText: { ...type.caption, fontWeight: "600", color: colors.navy700, flexShrink: 1 },
  sheetBg: { borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl },
  handle: { backgroundColor: colors.line, width: 40 },
  resultsHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.lg },
  resultsTitle: { ...type.h2, color: colors.ink },
  clearBtn: { minHeight: minTouch, justifyContent: "center", paddingHorizontal: space.sm },
  clearText: { ...type.body, fontWeight: "600", color: colors.navy700 },
  resultsList: { paddingHorizontal: space.lg, paddingBottom: space.xxl },
  emptyText: { ...type.body, color: colors.inkMuted, paddingVertical: space.lg },
});
