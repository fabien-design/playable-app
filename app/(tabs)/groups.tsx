import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { eventPrefill, REPORT_REASONS, useEventViews, useGroupViews } from "@/data/groups";
import { useActivePlayer } from "@/data/hooks";
import { usePlayerLocation } from "@/data/location";
import { useNow } from "@/data/venues";
import { applyGroupFilters, EMPTY_GROUP_FILTER, sportOptions, type GroupFilter } from "@/domain/groupFilters";
import { inTab, type GroupTab } from "@/domain/groups";
import { Banner } from "@/ui/components/Banner";
import { EventCard } from "@/ui/components/EventCard";
import { GroupFilterBar } from "@/ui/components/GroupFilterBar";
import { GroupCard } from "@/ui/components/GroupCard";
import { ReportSheet } from "@/ui/components/ReportSheet";
import { SegmentedControl } from "@/ui/components/SegmentedControl";
import { colors, space, type } from "@/ui/tokens";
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

  const inCurrentTab = useMemo(() => allGroups.filter((g) => inTab(g, tab, now)), [allGroups, tab, now]);
  const shown = useMemo(() => applyGroupFilters(inCurrentTab, filter), [inCurrentTab, filter]);
  const sports = useMemo(() => sportOptions(allGroups), [allGroups]);
  const events = tab === "adaptive" ? allEvents.filter((e) => e.adaptive) : allEvents;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title} accessibilityRole="header">
          Groups
        </Text>
        <Text style={styles.subtitle}>Play with people near you</Text>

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
        {shown.map((g) => (
          <GroupCard
            key={g.id}
            group={g}
            now={now}
            onJoin={() => actions.join(g)}
            onLeave={() => actions.leave(g)}
            onCancel={() => actions.cancel(g)}
            onReport={() => actions.setReporting(g)}
            onDevLeave={__DEV__ ? () => actions.devLeave(g) : undefined}
          />
        ))}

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
  h2: { ...type.h2, color: colors.ink, marginTop: space.lg },
  empty: { ...type.body, color: colors.inkMuted, paddingVertical: space.lg, textAlign: "center" },
  noMatch: { alignItems: "center" },
  clear: { minHeight: 44, minWidth: 44, justifyContent: "center", paddingHorizontal: space.md },
  clearText: { ...type.body, fontWeight: "600", color: colors.navy700, textDecorationLine: "underline" },
  banner: { marginTop: space.lg },
});
