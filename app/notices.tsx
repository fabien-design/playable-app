import { router, Stack } from "expo-router";
import { useEffect } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { useActivePlayer } from "@/data/hooks";
import { markNoticesRead, useNotices } from "@/data/notices";
import { useNow } from "@/data/venues";
import { NOTICE_ICON, timeAgoLabel } from "@/domain/groupNotices";
import { Icon } from "@/ui/components/Icon";
import { colors, minTouch, radius, space, type } from "@/ui/tokens";

/** Notices: what changed in your Groups (someone joined or left, cancelled, dissolved, new Organizer). */
export default function NoticesScreen() {
  const player = useActivePlayer();
  const list = useNotices(player?.id ?? null);
  const now = useNow();
  const unreadIds = list.filter((n) => !n.read).map((n) => n.id).join(",");

  // Opening the screen marks them read; the unread dot stays visible until the next visit.
  useEffect(() => {
    if (player && unreadIds) {
      const t = setTimeout(() => markNoticesRead(player.id), 1500);
      return () => clearTimeout(t);
    }
  }, [player, unreadIds]);

  return (
    <>
      <Stack.Screen options={{ presentation: "modal", headerShown: true, title: "Notices" }} />
      <ScrollView contentContainerStyle={styles.content}>
        {list.length === 0 ? (
          <View style={styles.empty}>
            <Icon name="bell-check-outline" size={40} color={colors.inkMuted} />
            <Text style={styles.emptyText}>Nothing new. You’ll see here when someone joins or leaves your Groups, or a Group is cancelled.</Text>
          </View>
        ) : null}
        {list.map((n) => (
          <Pressable
            key={n.id}
            style={[styles.row, !n.read && styles.unread]}
            accessibilityRole="button"
            accessibilityLabel={`${n.read ? "" : "New. "}${n.title}. ${n.body}. ${timeAgoLabel(n.createdAt, now)}`}
            accessibilityHint={n.venueId ? "Shows the Venue on the Map" : undefined}
            onPress={() => {
              if (!n.venueId) return;
              router.dismissTo({ pathname: "/", params: { focus: n.venueId } });
            }}
          >
            <View style={styles.icon}>
              <Icon name={NOTICE_ICON[n.kind]} size={22} color={colors.navy700} />
            </View>
            <View style={styles.text}>
              <Text style={styles.title}>{n.title}</Text>
              <Text style={styles.body}>{n.body}</Text>
              <Text style={styles.time}>{timeAgoLabel(n.createdAt, now)}</Text>
            </View>
            {!n.read ? (
              <View style={styles.newPill}>
                <Text style={styles.newText}>New</Text>
              </View>
            ) : null}
          </Pressable>
        ))}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.sm, paddingBottom: space.xxl },
  empty: { alignItems: "center", gap: space.md, paddingVertical: space.xxl },
  emptyText: { ...type.body, color: colors.inkMuted, textAlign: "center" },
  row: { flexDirection: "row", alignItems: "flex-start", gap: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: colors.surface, minHeight: minTouch, borderWidth: 1, borderColor: colors.line },
  unread: { borderColor: colors.navy700, backgroundColor: colors.navy100 },
  icon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  text: { flex: 1, gap: 2 },
  title: { ...type.body, fontWeight: "700", color: colors.ink },
  body: { ...type.small, color: colors.ink },
  time: { ...type.caption, color: colors.inkMuted },
  newPill: { backgroundColor: colors.navy700, borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2 },
  newText: { ...type.caption, fontWeight: "700", color: colors.white },
});
