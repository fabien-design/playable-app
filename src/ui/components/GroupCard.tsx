import { Pressable, StyleSheet, Text, View } from "react-native";

import type { GroupView } from "@/data/groups";
import { formatMiles } from "@/domain/distance";
import { dayTimeLabel, groupTag } from "@/domain/groups";

import { colors, minTouch, space, type } from "../tokens";
import { AvatarStack } from "./AvatarStack";
import { Button } from "./Button";
import { Card } from "./Card";
import { Icon } from "./Icon";
import { Pill } from "./Pill";

type Props = {
  group: GroupView;
  now: Date;
  onJoin: () => void;
  onLeave: () => void;
  onCancel: () => void;
  onReport: () => void;
  /** Dev only: a Going member leaves (demo the Waitlist). */
  onDevLeave?: () => void;
  /** Demo: another Player changes this Group (shown when you're in it). */
  onSimulate?: () => void;
  /** Tapping the Venue name shows the Venue on the Map. */
  onShowOnMap?: () => void;
  /** Hide the Venue line (on the Venue sheet). */
  hideVenue?: boolean;
};

/** A Group: title, Venue and distance, day and time, avatars + "7 / 10 going", tag, Join / Waitlist / Going ✓. */
export function GroupCard({ group: g, now, onJoin, onLeave, onCancel, onReport, onDevLeave, onSimulate, onShowOnMap, hideVenue = false }: Props) {
  const tag = groupTag(g);
  const when = dayTimeLabel(g.startsAt, now);
  const full = g.going >= g.capacity;

  return (
    <Card style={styles.card}>
      <View style={styles.titleRow}>
        <Text style={styles.title} accessibilityRole="header">
          {g.title}
        </Text>
        {g.adaptive ? (
          <View style={styles.adaptive} accessible accessibilityLabel="Adaptive sport">
            <Icon name="wheelchair-accessibility" size={16} color={colors.yes} />
          </View>
        ) : null}
        <Pressable onPress={onReport} accessibilityRole="button" accessibilityLabel={`Report ${g.title}`} style={styles.flag} hitSlop={4}>
          <Icon name="flag-outline" size={20} color={colors.inkMuted} />
        </Pressable>
      </View>

      {hideVenue ? null : onShowOnMap ? (
        <Pressable
          onPress={onShowOnMap}
          accessibilityRole="link"
          accessibilityLabel={`${g.venue.name}, ${formatMiles(g.distanceMi)}. Show on the Map`}
          style={[styles.line, styles.venueLink]}
        >
          <Icon name="map-marker" size={16} color={colors.navy700} />
          <Text style={styles.venueLinkText}>{g.venue.name}</Text>
          <Text style={styles.muted}>· {formatMiles(g.distanceMi)}</Text>
          <Icon name="chevron-right" size={16} color={colors.navy700} />
        </Pressable>
      ) : (
        <View style={styles.line}>
          <Icon name="map-marker-outline" size={16} color={colors.inkMuted} />
          <Text style={styles.muted}>
            {g.venue.name} · {formatMiles(g.distanceMi)}
          </Text>
        </View>
      )}
      <View style={styles.line}>
        <Icon name="clock-outline" size={16} color={colors.navy700} />
        <Text style={styles.when}>{when}</Text>
      </View>

      <View style={styles.bottom}>
        <View style={styles.people}>
          <AvatarStack initials={g.members.filter((m) => m.status === "going").map((m) => m.initials)} />
          <Text style={styles.muted} accessibilityLabel={`${g.going} of ${g.capacity} places taken${full ? ", full" : ""}`}>
            {g.going} / {g.capacity} going
          </Text>
          <Pill label={tag.label} variant={tag.variant} />
        </View>
        <Action g={g} when={when} onJoin={onJoin} onLeave={onLeave} onCancel={onCancel} />
      </View>

      {onSimulate && g.button !== "join" && g.button !== "waitlist" && g.button !== "closed" ? (
        <Pressable onPress={onSimulate} accessibilityRole="button" accessibilityLabel="Demo: simulate a change in this Group" style={styles.devLink}>
          <Text style={styles.link}>Demo: simulate a change</Text>
        </Pressable>
      ) : null}
      {onDevLeave && full ? (
        <Pressable onPress={onDevLeave} accessibilityRole="button" accessibilityLabel="Dev: a member leaves" style={styles.devLink}>
          <Text style={styles.link}>Dev: a member leaves</Text>
        </Pressable>
      ) : null}
    </Card>
  );
}

function Action({ g, when, onJoin, onLeave, onCancel }: { g: GroupView; when: string; onJoin: () => void; onLeave: () => void; onCancel: () => void }) {
  switch (g.button) {
    case "join":
      return <Button label="Join" onPress={onJoin} accessibilityLabel={`Join ${g.title}, ${when}`} />;
    case "waitlist":
      return <Button label="Waitlist" variant="muted" onPress={onJoin} accessibilityLabel={`Join the Waitlist for ${g.title}`} />;
    case "going":
      return (
        <View style={styles.stack}>
          <Button label="Going ✓" variant="secondary" onPress={onLeave} accessibilityLabel={`You're Going to ${g.title}. Leave`} accessibilityHint="Leaves this Group" />
          <LinkButton label="Leave" onPress={onLeave} a11y={`Leave ${g.title}`} />
        </View>
      );
    case "onWaitlist":
      return (
        <View style={styles.stack}>
          <Button label={`Waitlist #${g.waitlistPosition ?? 1}`} variant="muted" onPress={onLeave} accessibilityLabel={`You're number ${g.waitlistPosition ?? 1} on the Waitlist. Leave`} />
          <LinkButton label="Leave" onPress={onLeave} a11y={`Leave the Waitlist for ${g.title}`} />
        </View>
      );
    case "organizer":
      return (
        <View style={styles.stack}>
          <Pill label="Organizer" variant="open" />
          <LinkButton label="Cancel group" onPress={onCancel} a11y={`Cancel ${g.title}`} />
          <LinkButton label="Leave" onPress={onLeave} a11y={`Leave ${g.title} and hand it over`} />
        </View>
      );
    case "closed":
      return <Text style={styles.muted}>Started</Text>;
  }
}

function LinkButton({ label, onPress, a11y }: { label: string; onPress: () => void; a11y: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y} style={styles.linkBtn}>
      <Text style={styles.link}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.xs + 2 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  title: { ...type.h2, color: colors.ink, flex: 1 },
  adaptive: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: colors.yes, alignItems: "center", justifyContent: "center" },
  flag: { width: minTouch, height: minTouch, alignItems: "center", justifyContent: "center", marginRight: -space.md },
  line: { flexDirection: "row", alignItems: "center", gap: space.xs },
  muted: { ...type.small, color: colors.inkMuted },
  venueLink: { minHeight: minTouch, flexWrap: "wrap" },
  venueLinkText: { ...type.small, fontWeight: "600", color: colors.navy700, textDecorationLine: "underline", flexShrink: 1 },
  when: { ...type.body, fontWeight: "700", color: colors.ink },
  bottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: space.sm, marginTop: space.xs },
  people: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: space.sm, flexShrink: 1 },
  stack: { alignItems: "center" },
  linkBtn: { minHeight: minTouch, justifyContent: "center", paddingHorizontal: space.sm },
  link: { ...type.small, fontWeight: "600", color: colors.navy700 },
  devLink: { minHeight: minTouch, justifyContent: "center" },
});
