import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, Linking, Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { startCheckin } from "@/data/checkins";
import { eventPrefill, REPORT_REASONS, useEventViews, useGroupViews } from "@/data/groups";
import { useActivePlayer } from "@/data/hooks";
import { useVenueCorrections } from "@/data/corrections";
import { usePlayerLocation } from "@/data/location";
import { usePremium } from "@/data/premium";
import { useAffiliateOffer, useFeaturedFor } from "@/data/sponsored";
import { useNow, useVenueView } from "@/data/venues";
import { getSport, isSportKey, PICTOGRAM_KEYS, type PictogramKey } from "@/domain/catalog";
import { hoursToday } from "@/domain/hours";
import { venueSpeechText } from "@/domain/speech";
import { latestOutdated, outdatedLabel } from "@/domain/corrections";
import { feeIcon, feeLabel } from "@/domain/venueFee";
import { accessPills, HOURS_DOUBT_TEXT, hoursMayBeWrong } from "@/domain/venueText";
import { AffiliateCard } from "@/ui/components/AffiliateCard";
import { BookingHelp } from "@/ui/components/BookingHelp";
import { Button } from "@/ui/components/Button";
import { ConfidenceBar } from "@/ui/components/ConfidenceBar";
import { EventCard } from "@/ui/components/EventCard";
import { GroupCard } from "@/ui/components/GroupCard";
import { Icon } from "@/ui/components/Icon";
import { Pictogram } from "@/ui/components/Pictogram";
import { PictogramDetailSheet } from "@/ui/components/PictogramDetailSheet";
import { ReadAloudButton } from "@/ui/components/ReadAloudButton";
import { ReportSheet } from "@/ui/components/ReportSheet";
import { Pill } from "@/ui/components/Pill";
import { StateLegend } from "@/ui/components/StateLegend";
import { VenueIllustration } from "@/ui/components/VenueIllustration";
import { VenueLinks } from "@/ui/components/VenueLinks";
import { colors, minTouch, radius, space, type } from "@/ui/tokens";
import { useGroupActions } from "@/ui/useGroupActions";

const HEADER_HEIGHT = 240;

export default function VenueSheetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const location = usePlayerLocation();
  const venue = useVenueView(id, location.origin);
  const now = useNow();
  const [detail, setDetail] = useState<PictogramKey | null>(null);
  const [saved, setSaved] = useState(false);
  const player = useActivePlayer();
  const venueGroups = useGroupViews(location.origin, player?.id ?? null, { venueId: id });
  const venueEvents = useEventViews(location.origin, { venueId: id });
  const actions = useGroupActions(player?.id ?? null);
  const outdated = latestOutdated(useVenueCorrections(id), now);
  const { isPremium } = usePremium();
  const featured = useFeaturedFor(id ? [id] : []);
  const affiliate = useAffiliateOffer(venue?.sports[0] ?? "");

  if (!venue) {
    return (
      <View style={styles.missing}>
        <Stack.Screen options={{ headerShown: false }} />
        <Text style={styles.body}>Loading Venue…</Text>
      </View>
    );
  }

  const s = venue.summary;
  const playedHere = () => {
    if (!player) return;
    const r = startCheckin(player.id, venue.id);
    if (!r.ok) Alert.alert("Already checked in", r.error);
    else router.push({ pathname: "/checkin/[venueId]", params: { venueId: venue.id, checkinId: r.checkinId, before: String(venue.summary.segments) } });
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={{ paddingBottom: space.xxl + insets.bottom }}>
        <VenueIllustration kind={venue.illustration} height={HEADER_HEIGHT + insets.top} />

        <View style={styles.sheet}>
          <Text style={styles.name} accessibilityRole="header">
            {venue.name}
          </Text>

          {outdated ? (
            <View style={styles.warnBanner} accessible accessibilityRole="alert" accessibilityLabel={outdatedLabel(outdated.daysAgo)}>
              <Icon name="alert-outline" size={18} color={colors.partialText} />
              <Text style={styles.warnText}>{outdatedLabel(outdated.daysAgo)}</Text>
            </View>
          ) : null}

          {featured ? (
            <View style={styles.featured} accessible accessibilityLabel="Featured">
              <Icon name="star-circle-outline" size={18} color={colors.navy700} />
              <Text style={styles.featuredText}>Featured</Text>
            </View>
          ) : null}

          <View style={styles.pills}>
            {venue.sports.map((k) => (
              <Pill key={k} label={getSport(k).label} />
            ))}
            {accessPills(venue.accessType).map((label) => (
              <Pill key={label} label={label} />
            ))}
            <Pill label={feeLabel(venue.fee)} icon={feeIcon(venue.fee)} />
            {venue.open.open !== null ? <Pill label={venue.open.label} variant={venue.open.open ? "open" : "info"} /> : null}
          </View>

          <View style={styles.facts}>
            <Fact label="Hours" value={hoursToday(venue.schedule, now)} warning={hoursMayBeWrong(venue.summary.hours) ? HOURS_DOUBT_TEXT : undefined} />
            <Fact label="Surface" value={venue.surfaceLabel ?? "Not known"} />
            {venue.sportFact ? <Fact label={venue.sportFact.label} value={venue.sportFact.value} last /> : null}
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.h2} accessibilityRole="header">
              Accessibility
            </Text>
            <StateLegend />
          </View>
          <ReadAloudButton
            text={venueSpeechText({ name: venue.name, pictograms: s.pictograms, lastConfirmedDaysAgo: s.lastConfirmedDaysAgo })}
          />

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

          <VenueLinks venue={venue} playerId={player?.id ?? null} />

          <BookingHelp accessType={venue.accessType} isPremium={isPremium} onLockedPress={() => router.push("/premium" as never)} />

          <AffiliateCard
            offer={affiliate ? { sportLabel: isSportKey(affiliate.sport) ? getSport(affiliate.sport).label : affiliate.sport, shop: affiliate.shop, title: affiliate.title, body: affiliate.body } : null}
            onPress={() => Alert.alert("Demo only", "This shop is fictional and there is no real link. In the real app, Sport Near Me may earn a commission on purchases.")}
          />

          <View style={styles.buttons}>
            <View style={styles.button}>
              <Button label="I played here" onPress={playedHere} accessibilityHint="Checks you in for 20 points and asks up to 3 quick questions" />
            </View>
            <View style={styles.button}>
              <Button label="Report a problem" variant="secondary" onPress={() => router.push({ pathname: "/correction/[venueId]", params: { venueId: venue.id } })} accessibilityHint="Tell us a fact shown here is wrong or out of date" />
            </View>
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.h2} accessibilityRole="header">
              Groups here
            </Text>
          </View>
          {venueGroups.length === 0 ? <Text style={styles.body}>No upcoming Group at this Venue yet.</Text> : null}
          {venueGroups.map((g) => (
            <GroupCard
              key={g.id}
              group={g}
              now={now}
              hideVenue
              onJoin={() => actions.join(g)}
              onLeave={() => actions.leave(g)}
              onCancel={() => actions.cancel(g)}
              onReport={() => actions.setReporting(g)}
              onDevLeave={__DEV__ ? () => actions.devLeave(g) : undefined}
              onSimulate={__DEV__ ? () => actions.simulate(g) : undefined}
            />
          ))}
          {venue.accessType !== "members" ? (
            <Button label="Start a group" variant="secondary" icon="plus" onPress={() => actions.startGroupAt(venue.id)} accessibilityLabel={`Start a group at ${venue.name}`} />
          ) : (
            <Text style={styles.body}>Members-only Venue: Groups can’t be started here.</Text>
          )}

          {venueEvents.length > 0 ? (
            <>
              <Text style={styles.h2} accessibilityRole="header">
                Found online by AI
              </Text>
              {venueEvents.map((e) => (
                <EventCard
                  key={e.id}
                  event={e}
                  now={now}
                  hideVenue
                  onOpenSource={() => Linking.openURL(e.sourceUrl)}
                  onMakeGroup={() => router.push({ pathname: "/group/new", params: eventPrefill(e) })}
                />
              ))}
            </>
          ) : null}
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
            onPress={() => Share.share({ message: `${venue.name} on Sport Near Me (demo)` })}
          />
        </View>
      </View>

      <ReportSheet
        visible={actions.reporting !== null}
        title={actions.reporting?.title ?? ""}
        reasons={REPORT_REASONS}
        onSubmit={actions.submitReport}
        onClose={() => actions.setReporting(null)}
      />

      <PictogramDetailSheet
        pictogram={detail}
        status={detail ? s.pictograms[detail] : null}
        now={now}
        venueId={id}
        onClose={() => setDetail(null)}
      />
    </View>
  );
}

function Fact({ label, value, last = false, warning }: { label: string; value: string; last?: boolean; warning?: string }) {
  return (
    <View
      style={[styles.fact, !last && styles.factDivider]}
      accessible
      accessibilityLabel={`${label}: ${value}${warning ? `. ${warning}` : ""}`}
    >
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
      {warning ? (
        <View style={styles.factWarn}>
          <Icon name="alert-outline" size={14} color={colors.partialText} />
          <Text style={styles.factWarnText}>{warning}</Text>
        </View>
      ) : null}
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
  featured: { flexDirection: "row", alignItems: "center", gap: space.xs, alignSelf: "flex-start", minHeight: 32 },
  featuredText: { ...type.small, fontWeight: "700", color: colors.navy700 },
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
  factWarn: { flexDirection: "row", alignItems: "center", gap: 4 },
  factWarnText: { ...type.caption, fontWeight: "600", color: colors.partialText },
  warnBanner: { flexDirection: "row", alignItems: "center", gap: space.sm, backgroundColor: colors.partialBg, borderRadius: radius.md, padding: space.md },
  warnText: { ...type.small, fontWeight: "600", color: colors.partialText, flex: 1 },
  sectionHeader: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: space.sm },
  h2: { ...type.h2, color: colors.ink },
  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: space.lg },
  cell: { width: "25%", alignItems: "center", paddingHorizontal: 2 },
  buttons: { flexDirection: "column", gap: space.sm },
  button: { alignSelf: "stretch" },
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
