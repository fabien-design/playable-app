// Modal: Start a group at a Venue. Day and time are Boston time, whatever the phone's timezone.
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Alert, Pressable, Share, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { startGroup, startGroupSeries } from "@/data/groups";
import { useActivePlayer } from "@/data/hooks";
import { usePremium } from "@/data/premium";
import { usePlayerLocation } from "@/data/location";
import { useVenueView } from "@/data/venues";
import { getSport, isSportKey, type SportKey } from "@/domain/catalog";
import { inviteText } from "@/domain/groupSeries";
import { CAPACITY_RANGE, clockLabel, LEVEL_LABELS, validateNewGroup, type GroupLevel } from "@/domain/groups";
import { addDaysNY, nyParts, nyToUtc, type NYDate } from "@/domain/time";
import { Button } from "@/ui/components/Button";
import { Chip } from "@/ui/components/Chip";
import { Icon } from "@/ui/components/Icon";
import { PremiumLock } from "@/ui/components/PremiumLock";
import { colors, minTouch, radius, space, type } from "@/ui/tokens";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DURATIONS = [60, 90, 120, 180];
const LEVELS: GroupLevel[] = ["all", "beginner", "level1", "level2", "level3"];
const DAYS_SHOWN = 14;

type Params = { venueId: string; sport?: string; startsAt?: string; title?: string; beginnerFriendly?: string; adaptive?: string };

/** First slot: the prefilled time, else 6:00 PM today if it's still ahead, else the next half hour + 30 min. */
function initialSlot(now: Date, startsAt?: string): { dayIndex: number; minute: number } {
  if (startsAt && !Number.isNaN(new Date(startsAt).getTime())) {
    const p = nyParts(new Date(startsAt));
    const today = nyParts(now);
    const dayIndex = Math.max(0, Math.round((Date.UTC(p.year, p.month - 1, p.day) - Date.UTC(today.year, today.month - 1, today.day)) / 86_400_000));
    return { dayIndex: Math.min(dayIndex, DAYS_SHOWN - 1), minute: p.hour * 60 + p.minute };
  }
  const p = nyParts(now);
  const nowMin = p.hour * 60 + p.minute;
  if (nowMin + 30 <= 18 * 60) return { dayIndex: 0, minute: 18 * 60 };
  const next = Math.ceil((nowMin + 30) / 30) * 30;
  return next >= 23 * 60 ? { dayIndex: 1, minute: 18 * 60 } : { dayIndex: 0, minute: next };
}

const dayLabel = (d: NYDate, i: number) => {
  if (i === 0) return "Today";
  if (i === 1) return "Tomorrow";
  const wd = new Date(Date.UTC(d.year, d.month - 1, d.day)).getUTCDay();
  return `${WEEKDAYS[wd]} ${d.day}`;
};

export default function StartGroupScreen() {
  const params = useLocalSearchParams<Params>();
  const insets = useSafeAreaInsets();
  const player = useActivePlayer();
  const location = usePlayerLocation();
  const venue = useVenueView(params.venueId, location.origin);
  const [now] = useState(() => new Date());

  const firstSport: SportKey | null = params.sport && isSportKey(params.sport) ? params.sport : null;
  const [sport, setSport] = useState<SportKey | null>(firstSport);
  const [title, setTitle] = useState(params.title ?? "");
  const [titleEdited, setTitleEdited] = useState(Boolean(params.title));
  const slot = useMemo(() => initialSlot(now, params.startsAt), [now, params.startsAt]);
  const [dayIndex, setDayIndex] = useState(slot.dayIndex);
  const [minute, setMinute] = useState(slot.minute);
  const [duration, setDuration] = useState(90);
  const [capacity, setCapacity] = useState(10);
  const [level, setLevel] = useState<GroupLevel>("all");
  const [beginner, setBeginner] = useState(params.beginnerFriendly === "1");
  const [adaptive, setAdaptive] = useState(params.adaptive === "1");
  const [tried, setTried] = useState(false);
  const [repeat, setRepeat] = useState(0);
  const [seriesErrors, setSeriesErrors] = useState<string[]>([]);
  const { isPremium } = usePremium();

  const days = useMemo(() => Array.from({ length: DAYS_SHOWN }, (_, i) => addDaysNY(now, i)), [now]);

  if (!venue) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: "Start a group" }} />
        <Text style={styles.muted}>Loading Venue…</Text>
      </View>
    );
  }

  const chosenSport: SportKey = sport ?? venue.sports[0];
  const defaultTitle = `Pick-up ${getSport(chosenSport).label.toLowerCase()}`;
  const shownTitle = titleEdited ? title : defaultTitle;
  const day = days[dayIndex];
  const startsAt = nyToUtc(day.year, day.month, day.day, Math.floor(minute / 60), minute % 60).toISOString();
  const input = { venueId: venue.id, sport: chosenSport, title: shownTitle, startsAt, durationMin: duration, capacity, level, beginnerFriendly: beginner, adaptive };
  const errors = validateNewGroup(input, venue, new Date());

  const submit = () => {
    setTried(true);
    if (!player) return;
    if (isPremium && repeat >= 2) {
      const rs = startGroupSeries(input, player.id, repeat);
      if (!rs.ok) {
        setSeriesErrors(rs.errors);
        return;
      }
      setSeriesErrors([]);
      Alert.alert("Group series started", `${shownTitle} · ${repeat} weekly sessions from ${dayLabel(day, dayIndex)} · ${clockLabel(new Date(startsAt))}. You're the Organizer.`);
      router.back();
      return;
    }
    const r = startGroup(input, player.id);
    if (!r.ok) return;
    Alert.alert("Group started", `${shownTitle} · ${dayLabel(day, dayIndex)} · ${clockLabel(new Date(startsAt))}. You're the Organizer.`);
    router.back();
  };

  const share = () => {
    Share.share({ message: inviteText({ title: shownTitle, venueName: venue.name, startsAt }) }).catch(() => {});
  };

  const stepMinute = (delta: number) => setMinute((m) => Math.min(23 * 60 + 30, Math.max(6 * 60, m + delta)));

  return (
    <>
      <Stack.Screen options={{ title: "Start a group" }} />
      <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: space.xxl + insets.bottom }]} keyboardShouldPersistTaps="handled">
        <View style={styles.venueRow}>
          <Icon name="map-marker-outline" size={18} color={colors.navy700} />
          <Text style={styles.venue}>{venue.name}</Text>
        </View>

        <Field label="Sport">
          <View style={styles.wrap}>
            {venue.sports.map((s) => (
              <Chip key={s} label={getSport(s).label} icon={getSport(s).icon} selected={s === chosenSport} onPress={() => setSport(s)} />
            ))}
          </View>
        </Field>

        <Field label="Title">
          <TextInput
            value={shownTitle}
            onChangeText={(t) => {
              setTitle(t);
              setTitleEdited(true);
            }}
            placeholder={defaultTitle}
            placeholderTextColor={colors.inkMuted}
            maxLength={60}
            style={styles.input}
            accessibilityLabel="Group title"
          />
        </Field>

        <Field label="Day">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {days.map((d, i) => (
              <Chip key={i} label={dayLabel(d, i)} selected={i === dayIndex} onPress={() => setDayIndex(i)} />
            ))}
          </ScrollView>
        </Field>

        <Field label="Time (Boston)">
          <Stepper
            value={clockLabel(new Date(startsAt))}
            onMinus={() => stepMinute(-30)}
            onPlus={() => stepMinute(30)}
            minusLabel="30 minutes earlier"
            plusLabel="30 minutes later"
          />
        </Field>

        <Field label="Duration">
          <View style={styles.wrap}>
            {DURATIONS.map((d) => (
              <Chip key={d} label={d % 60 === 0 ? `${d / 60} h` : `${Math.floor(d / 60)} h ${d % 60}`} selected={d === duration} onPress={() => setDuration(d)} accessibilityLabel={`${d} minutes`} />
            ))}
          </View>
        </Field>

        <Field label="Places">
          <Stepper
            value={String(capacity)}
            onMinus={() => setCapacity((c) => Math.max(CAPACITY_RANGE.min, c - 1))}
            onPlus={() => setCapacity((c) => Math.min(CAPACITY_RANGE.max, c + 1))}
            minusLabel="One place fewer"
            plusLabel="One more place"
          />
        </Field>

        <Field label="Level">
          <View style={styles.wrap}>
            {LEVELS.map((l) => (
              <Chip key={l} label={LEVEL_LABELS[l]} selected={l === level} onPress={() => setLevel(l)} />
            ))}
          </View>
        </Field>

        <Toggle label="Beginners welcome" value={beginner} onChange={setBeginner} />
        <Toggle label="Adaptive sport" value={adaptive} onChange={setAdaptive} />

        {isPremium ? (
          <Field label="Repeat weekly">
            <View style={styles.wrap}>
              {[0, 2, 3, 4].map((n) => (
                <Chip key={n} label={n === 0 ? "Off" : `${n} sessions`} icon="repeat" selected={n === repeat} onPress={() => setRepeat(n)} accessibilityLabel={n === 0 ? "Repeat weekly off" : `Repeat weekly, ${n} sessions`} />
              ))}
            </View>
          </Field>
        ) : (
          <PremiumLock label="Repeat weekly" onPress={() => router.push("/premium")} />
        )}

        {seriesErrors.length > 0 ? (
          <View style={styles.errors} accessibilityLiveRegion="assertive">
            {seriesErrors.map((e) => (
              <Text key={e} style={styles.error}>
                {e}
              </Text>
            ))}
          </View>
        ) : null}

        {tried && errors.length > 0 ? (
          <View style={styles.errors} accessibilityLiveRegion="assertive">
            {errors.map((e) => (
              <Text key={e} style={styles.error}>
                {e}
              </Text>
            ))}
          </View>
        ) : null}

        <Button label="Start group" onPress={submit} />
        {isPremium ? (
          <Pressable onPress={share} accessibilityRole="button" accessibilityLabel="Share invite" style={styles.shareBtn}>
            <Icon name="share-variant" size={20} color={colors.navy700} />
            <Text style={styles.shareText}>Share invite</Text>
          </Pressable>
        ) : null}
        <Text style={styles.muted}>Public venues only. You’ll be the Organizer and Going.</Text>
      </ScrollView>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

function Stepper({ value, onMinus, onPlus, minusLabel, plusLabel }: { value: string; onMinus: () => void; onPlus: () => void; minusLabel: string; plusLabel: string }) {
  return (
    <View style={styles.stepper}>
      <Pressable onPress={onMinus} accessibilityRole="button" accessibilityLabel={minusLabel} style={styles.stepBtn}>
        <Icon name="minus" size={22} color={colors.navy700} />
      </Pressable>
      <Text style={styles.stepValue} accessibilityLiveRegion="polite">
        {value}
      </Text>
      <Pressable onPress={onPlus} accessibilityRole="button" accessibilityLabel={plusLabel} style={styles.stepBtn}>
        <Icon name="plus" size={22} color={colors.navy700} />
      </Pressable>
    </View>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.toggle}>
      <Text style={styles.toggleText}>{label}</Text>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={label} trackColor={{ true: colors.navy700, false: colors.line }} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  content: { padding: space.lg, gap: space.lg },
  venueRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  venue: { ...type.h2, color: colors.ink, flex: 1 },
  field: { gap: space.sm },
  label: { ...type.label, color: colors.inkMuted },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  row: { gap: space.sm, paddingVertical: space.xs },
  input: { ...type.body, color: colors.ink, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: space.md },
  stepper: { flexDirection: "row", alignItems: "center", gap: space.md, alignSelf: "flex-start", backgroundColor: colors.surface, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line },
  stepBtn: { width: minTouch, height: minTouch, alignItems: "center", justifyContent: "center" },
  stepValue: { ...type.body, fontWeight: "700", color: colors.ink, minWidth: 90, textAlign: "center" },
  toggle: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: minTouch },
  toggleText: { ...type.body, color: colors.ink, flex: 1 },
  errors: { backgroundColor: colors.noBg, borderRadius: radius.md, padding: space.md, gap: 4 },
  error: { ...type.small, color: colors.noText },
  shareBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm, minHeight: minTouch },
  shareText: { ...type.body, fontWeight: "700", color: colors.navy700 },
  muted: { ...type.small, color: colors.inkMuted },
});
