import { router } from "expo-router";
import { Fragment, useMemo, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { eventPrefill, REPORT_REASONS, useEventViews, useGroupViews } from "@/data/groups";
import { useActivePlayer } from "@/data/hooks";
import { useUnreadNoticeCount } from "@/data/notices";
import { usePlayerLocation } from "@/data/location";
import { useNow } from "@/data/venues";
import { applyGroupFilters, EMPTY_GROUP_FILTER, sportOptions, type GroupFilter } from "@/domain/groupFilters";
import { inTab, type GroupTab } from "@/domain/groups";
import { AdBanner } from "@/ui/ads/AdBanner";
import { Banner } from "@/ui/components/Banner";
import { EventCard } from "@/ui/components/EventCard";
import { Icon } from "@/ui/components/Icon";
import { GroupFilterBar } from "@/ui/components/GroupFilterBar";
import { GroupCard } from "@/ui/components/GroupCard";
import { ReportSheet } from "@/ui/components/ReportSheet";
import { SegmentedControl } from "@/ui/components/SegmentedControl";
import { colors, minTouch, radius, space, type } from "@/ui/tokens";
import { useGroupActions } from "@/ui/useGroupActions";

const TABS = [
  { value: "today", label: "Today" },
  { value: "week", label: "This week" },
  { value: "adaptive", label: "Adaptive" },
] as const;

const EMPTY: Record<GroupTab, string> = {
  today: "No Group today near you yet. Start one from a Venue on the Map.",
  week: "No Group this week near you yet. Start one from a Venue on the Map.",
  adaptive: "No adaptive Group near you yet.",
};

export default function GroupsScreen() {
  const [tab, setTab] = useState<GroupTab>("today");
  const [filter, setFilter] = useState<GroupFilter>(EMPTY_GROUP_FILTER);
  const player = useActivePlayer();
  const location = usePlayerLocation();
  const now = useNow();
  const allGroups = useGroupViews(location.origin, player?.id ?? null);
  const allEvents = useEventViews(location.origin);
  const actions = useGroupActions(player?.id ?? null);
  const unread = useUnreadNoticeCount(player?.id ?? null);

  const inCurrentTab = useMemo(() => allGroups.filter((g) => inTab(g, tab, now)), [allGroups, tab, now]);
  const shown = useMemo(() => applyGroupFilters(inCurrentTab, filter), [inCurrentTab, filter]);
  const sports = useMemo(() => sportOptions(allGroups), [allGroups]);
  const events = tab === "adaptive" ? allEvents.filter((e) => e.adaptive) : allEvents;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.title} accessibilityRole="header">
              Groups
            </Text>
            <Text style={styles.subtitleTight}>Play with people near you</Text>
          </View>
          <Pressable
            onPress={() => router.push("/notices")}
            accessibilityRole="button"
            accessibilityLabel={unread > 0 ? `Notices, ${unread} new` : "Notices"}
            style={styles.bell}
          >
            <Icon name={unread > 0 ? "bell-ring-outline" : "bell-outline"} size={24} color={colors.navy700} />
            {unread > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{unread > 9 ? "9+" : unread}</Text>
              </View>
            ) : null}
          </Pressable>
        </View>

        <View style={styles.search}>
          <Icon name="magnify" size={20} color={colors.inkMuted} />
          <TextInput
            value={filter.query ?? ""}
            onChangeText={(q) => setFilter({ ...filter, query: q })}
            placeholder="Search a Venue, a Group or a sport"
            placeholderTextColor={colors.inkMuted}
            accessibilityLabel="Search Groups by Venue, title or sport"
            returnKeyType="search"
            style={styles.searchInput}
          />
          {filter.query ? (
            <Pressable onPress={() => setFilter({ ...filter, query: "" })} accessibilityRole="button" accessibilityLabel="Clear search" style={styles.searchClear}>
              <Icon name="close-circle" size={18} color={colors.inkMuted} />
            </Pressable>
          ) : null}
        </View>

        <SegmentedControl options={TABS} value={tab} onChange={setTab} />

        <GroupFilterBar value={filter} onChange={setFilter} sports={sports} />

        {inCurrentTab.length === 0 ? <Text style={styles.empty}>{EMPTY[tab]}</Text> : null}
        {inCurrentTab.length > 0 && shown.length === 0 ? (
          <View style={styles.noMatch}>
            <Text style={styles.empty}>No Group matches these filters.</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear filters"
              onPress={() => setFilter(EMPTY_GROUP_FILTER)}
              style={styles.clear}
            >
              <Text style={styles.clearText}>Clear filters</Text>
            </Pressable>
          </View>
        ) : null}
        {shown.map((g, i) => (
          <Fragment key={g.id}>
          {i === 2 ? <AdBanner /> : null}
          <GroupCard
            group={g}
            now={now}
            onJoin={() => actions.join(g)}
            onLeave={() => actions.leave(g)}
            onCancel={() => actions.cancel(g)}
            onReport={() => actions.setReporting(g)}
            onDevLeave={__DEV__ ? () => actions.devLeave(g) : undefined}
            onSimulate={__DEV__ ? () => actions.simulate(g) : undefined}
            onShowOnMap={() => router.navigate({ pathname: "/", params: { focus: g.venue.id } })}
          />
          </Fragment>
        ))}
        {shown.length > 0 && shown.length <= 2 ? <AdBanner /> : null}

        {events.length > 0 ? (
          <>
            <Text style={styles.h2} accessibilityRole="header">
              Found online by AI
            </Text>
            <Text style={styles.subtitle}>Events published by organizations. Sign up with them, not in the app.</Text>
            {events.map((e) => (
              <EventCard
                key={e.id}
                event={e}
                now={now}
                onOpenSource={() => Linking.openURL(e.sourceUrl)}
                onMakeGroup={() => router.push({ pathname: "/group/new", params: eventPrefill(e) })}
              />
            ))}
          </>
        ) : null}

        <View style={styles.banner}>
          <Banner text="Public venues only · report any behavior · code of conduct" />
        </View>
      </ScrollView>

      <ReportSheet
        visible={actions.reporting !== null}
        title={actions.reporting?.title ?? ""}
        reasons={REPORT_REASONS}
        onSubmit={actions.submitReport}
        onClose={() => actions.setReporting(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xxl },
  title: { ...type.title, color: colors.ink },
  subtitle: { ...type.body, color: colors.inkMuted, marginTop: -space.sm },
  subtitleTight: { ...type.body, color: colors.inkMuted },
  header: { flexDirection: "row", alignItems: "center", gap: space.md },
  headerText: { flex: 1 },
  bell: { width: minTouch, height: minTouch, borderRadius: minTouch / 2, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.line },
  badge: { position: "absolute", top: -2, right: -2, minWidth: 20, paddingHorizontal: 4, height: 20, borderRadius: 10, backgroundColor: colors.no, alignItems: "center", justifyContent: "center" },
  badgeText: { ...type.caption, fontWeight: "700", color: colors.white },
  search: { flexDirection: "row", alignItems: "center", gap: space.sm, backgroundColor: colors.surface, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, paddingHorizontal: space.md, minHeight: minTouch },
  searchInput: { flex: 1, ...type.body, color: colors.ink, paddingVertical: space.sm },
  searchClear: { width: minTouch, height: minTouch, alignItems: "center", justifyContent: "center", marginRight: -space.md },
  h2: { ...type.h2, color: colors.ink, marginTop: space.lg },
  empty: { ...type.body, color: colors.inkMuted, paddingVertical: space.lg, textAlign: "center" },
  noMatch: { alignItems: "center" },
  clear: { minHeight: 44, minWidth: 44, justifyContent: "center", paddingHorizontal: space.md },
  clearText: { ...type.body, fontWeight: "600", color: colors.navy700, textDecorationLine: "underline" },
  banner: { marginTop: space.lg },
});
