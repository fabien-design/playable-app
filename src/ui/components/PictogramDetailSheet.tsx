import { Linking, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { getPictogram, type PictogramKey } from "@/domain/catalog";
import type { FieldStatus } from "@/domain/confidence";
import { pictogramStateText } from "@/domain/format";
import { useFieldEvidence } from "@/data/evidence";
import { statusSourceText } from "@/domain/venueText";

import { stateStyle } from "../stateStyle";
import { colors, radius, space, type } from "../tokens";
import { Button } from "./Button";
import { EvidenceList } from "./EvidenceList";
import { Pictogram } from "./Pictogram";

type Props = {
  pictogram: PictogramKey | null;
  status: FieldStatus | null;
  now: Date;
  venueId?: string;
  onClose: () => void;
};

/** Small sheet opened by tapping a pictogram on the Venue sheet: description, state, sources. */
function Evidence({ venueId, field, now }: { venueId: string; field: PictogramKey; now: Date }) {
  const items = useFieldEvidence(venueId, field);
  return <EvidenceList items={items} now={now} onOpenSource={(url) => void Linking.openURL(url)} />;
}

export function PictogramDetailSheet({ pictogram, status, now, venueId, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const visible = pictogram !== null && status !== null;
  const p = pictogram ? getPictogram(pictogram) : null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close details" />
      {p && status ? (
        <View style={[styles.sheet, { paddingBottom: space.xl + insets.bottom }]} accessibilityViewIsModal>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Pictogram pictogram={p.key} state={status.state} estimated={status.estimated} size="sm" />
            <View style={styles.headerText}>
              <Text style={styles.title} accessibilityRole="header">
                {p.label}
              </Text>
              <Text style={[styles.state, { color: stateStyle[status.state].text }]}>
                {pictogramStateText(status.state, { estimated: status.estimated })}
              </Text>
            </View>
          </View>
          <Text style={styles.body}>{p.description}</Text>
          <Text style={styles.source}>{statusSourceText(status, now)}</Text>
          {status.estimated && status.topSource === "ai" ? (
            <Text style={styles.source}>AI estimate, not confirmed by players</Text>
          ) : null}
          {venueId ? <Evidence venueId={venueId} field={p.key} now={now} /> : null}
          <Button label="Close" variant="secondary" onPress={onClose} />
        </View>
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(11, 42, 69, 0.35)" },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: space.xl,
    paddingTop: space.sm,
    gap: space.md,
  },
  handle: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: colors.line, marginBottom: space.sm },
  header: { flexDirection: "row", alignItems: "center", gap: space.md },
  headerText: { flex: 1 },
  title: { ...type.h2, color: colors.ink },
  state: { ...type.small, fontWeight: "600" },
  body: { ...type.body, color: colors.ink },
  source: { ...type.small, color: colors.inkMuted },
});
