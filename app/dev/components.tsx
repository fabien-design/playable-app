// Hidden dev route: every base component in every state. Open it from Profile (dev builds only)
// or with the link playable://dev/components.
import { Stack } from "expo-router";
import { useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { PICTOGRAM_KEYS, PICTOGRAM_STATES, type PictogramKey, type PictogramState } from "@/domain/catalog";
import { pictogramStateText } from "@/domain/format";
import { AvatarStack } from "@/ui/components/AvatarStack";
import { Banner } from "@/ui/components/Banner";
import { Button } from "@/ui/components/Button";
import { Card } from "@/ui/components/Card";
import { Chip } from "@/ui/components/Chip";
import { ConfidenceBar } from "@/ui/components/ConfidenceBar";
import { Pictogram } from "@/ui/components/Pictogram";
import { Pill } from "@/ui/components/Pill";
import { SegmentedControl } from "@/ui/components/SegmentedControl";
import { StateLegend } from "@/ui/components/StateLegend";
import { colors, space, type } from "@/ui/tokens";

// Riverside Park Courts, as in docs/design/mockup-map-venue.png.
const RIVERSIDE: Record<PictogramKey, PictogramState> = {
  path: "yes",
  entrance: "yes",
  surface: "yes",
  toilets: "yes",
  changing_rooms: "partial",
  parking: "partial",
  seating: "yes",
  lighting: "yes",
  low_vision: "unverified",
  deaf_hoh: "unverified",
  sensory: "partial",
  adapted_equipment: "no",
};

const VARIANTS: { state: PictogramState; estimated?: boolean }[] = [
  ...PICTOGRAM_STATES.map((state) => ({ state })),
  { state: "yes", estimated: true },
];

type Tab = "today" | "week" | "adaptive";

export default function DevComponentsScreen() {
  const [tab, setTab] = useState<Tab>("today");
  const [chips, setChips] = useState({ basketball: true, accessible: false, lit: false, open: false });
  const toggle = (k: keyof typeof chips) => setChips((c) => ({ ...c, [k]: !c[k] }));

  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: "Components (dev)" }} />
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <Section title="Buttons">
          <Button label="Directions" icon="navigation-variant" onPress={() => {}} />
          <Button label="I'm going" variant="secondary" onPress={() => {}} />
          <Button label="Waitlist" variant="muted" onPress={() => {}} />
          <Button label="Join (disabled)" disabled onPress={() => {}} />
        </Section>

        <Section title="Chips (tap to toggle)">
          <View style={styles.wrap}>
            <Chip label="Basketball" icon="basketball" selected={chips.basketball} onPress={() => toggle("basketball")} />
            <Chip
              label="Accessible"
              icon="wheelchair-accessibility"
              iconColor={colors.yes}
              selected={chips.accessible}
              onPress={() => toggle("accessible")}
            />
            <Chip label="Lit" icon="lightbulb-outline" iconColor={colors.accent} selected={chips.lit} onPress={() => toggle("lit")} />
            <Chip label="Open now" icon="clock-outline" selected={chips.open} onPress={() => toggle("open")} />
          </View>
        </Section>

        <Section title="Pills">
          <View style={styles.wrap}>
            <Pill label="Basketball" />
            <Pill label="Free" />
            <Pill label="Public" />
            <Pill label="Open · till 10 PM" variant="open" />
            <Pill label="Level 2" variant="level" />
            <Pill label="Beginners welcome" variant="beginner" />
          </View>
        </Section>

        <Section title="Pictogram states (lg)">
          <StateLegend />
          <View style={styles.grid}>
            {VARIANTS.map((v) => (
              <View key={`${v.state}-${v.estimated ?? false}`} style={styles.gridCell}>
                <Pictogram pictogram="lighting" state={v.state} estimated={v.estimated} />
                <Text style={styles.caption}>{pictogramStateText(v.state, { estimated: v.estimated })}</Text>
              </View>
            ))}
          </View>
        </Section>

        <Section title="Pictogram states (sm)">
          <View style={styles.row}>
            {VARIANTS.map((v) => (
              <Pictogram
                key={`${v.state}-${v.estimated ?? false}`}
                pictogram="toilets"
                state={v.state}
                estimated={v.estimated}
                size="sm"
              />
            ))}
          </View>
        </Section>

        <Section title="Accessibility grid (Riverside Park Courts)">
          <View style={styles.headerRow}>
            <Text style={styles.h2}>Accessibility</Text>
            <StateLegend />
          </View>
          <View style={styles.grid}>
            {PICTOGRAM_KEYS.map((k) => (
              <View key={k} style={styles.gridCell}>
                <Pictogram pictogram={k} state={RIVERSIDE[k]} onPress={() => {}} />
              </View>
            ))}
          </View>
        </Section>

        <Section title="Confidence bar">
          <ConfidenceBar segments={4} lastConfirmedDaysAgo={3} playerCount={4} />
          <ConfidenceBar segments={2} lastConfirmedDaysAgo={1} playerCount={1} />
          <ConfidenceBar segments={0} lastConfirmedDaysAgo={null} playerCount={0} />
        </Section>

        <Section title="Card + avatars">
          <Card style={{ gap: space.sm }}>
            <Text style={styles.h2}>Pick-up basketball</Text>
            <Text style={styles.muted}>Riverside Park Courts · 0.4 mi</Text>
            <Text style={styles.body}>Today · 6:00 PM</Text>
            <View style={styles.row}>
              <AvatarStack initials={["AK", "MJ", "SL", "PR"]} />
              <Text style={styles.muted}>7 / 10 going</Text>
              <Pill label="Beginners welcome" variant="beginner" />
            </View>
          </Card>
        </Section>

        <Section title="Segmented control">
          <SegmentedControl<Tab>
            options={[
              { value: "today", label: "Today" },
              { value: "week", label: "This week" },
              { value: "adaptive", label: "Adaptive" },
            ]}
            value={tab}
            onChange={setTab}
          />
        </Section>

        <Section title="Banner">
          <Banner text="Public venues only · report any behavior · code of conduct" />
        </Section>
      </ScrollView>
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {title}
      </Text>
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.xl, paddingBottom: space.xxl * 2 },
  section: { gap: space.sm },
  sectionTitle: { ...type.label, color: colors.inkMuted },
  sectionBody: { backgroundColor: colors.surface, borderRadius: 16, padding: space.lg, gap: space.md },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  row: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: space.md },
  headerRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: space.sm },
  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: space.lg },
  gridCell: { width: "25%", alignItems: "center", gap: space.xs },
  caption: { ...type.caption, color: colors.inkMuted, textAlign: "center" },
  h2: { ...type.h2, color: colors.ink },
  body: { ...type.body, color: colors.ink },
  muted: { ...type.small, color: colors.inkMuted },
});
