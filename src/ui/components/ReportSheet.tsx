import { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, minTouch, radius, space, type } from "../tokens";
import { Button } from "./Button";
import { Icon } from "./Icon";

type Props = {
  visible: boolean;
  title: string;
  reasons: readonly string[];
  onSubmit: (reason: string, note: string) => void;
  onClose: () => void;
};

/** Report a Group: pick a short reason, optional note. */
export function ReportSheet({ visible, title, reasons, onSubmit, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const [reason, setReason] = useState<string | null>(null);
  const [note, setNote] = useState("");

  const close = () => {
    setReason(null);
    setNote("");
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close} accessibilityRole="button" accessibilityLabel="Close report" />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={[styles.sheet, { paddingBottom: space.xl + insets.bottom }]} accessibilityViewIsModal>
          <Text style={styles.title} accessibilityRole="header">
            Report “{title}”
          </Text>
          <Text style={styles.body}>What’s wrong? A moderator will review your report.</Text>
          {reasons.map((r) => {
            const on = r === reason;
            return (
              <Pressable
                key={r}
                onPress={() => setReason(r)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={r}
                style={[styles.option, on && styles.optionOn]}
              >
                <Icon name={on ? "radiobox-marked" : "radiobox-blank"} size={22} color={on ? colors.navy700 : colors.inkMuted} />
                <Text style={styles.optionText}>{r}</Text>
              </Pressable>
            );
          })}
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Add details (optional)"
            placeholderTextColor={colors.inkMuted}
            maxLength={300}
            multiline
            style={styles.input}
            accessibilityLabel="Details, optional"
          />
          <Button label="Send report" disabled={!reason} onPress={() => reason && (onSubmit(reason, note), close())} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(11, 42, 69, 0.35)" },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.xl, gap: space.sm },
  title: { ...type.h2, color: colors.ink },
  body: { ...type.small, color: colors.inkMuted, marginBottom: space.xs },
  option: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: minTouch, borderRadius: radius.md, paddingHorizontal: space.sm },
  optionOn: { backgroundColor: colors.navy100 },
  optionText: { ...type.body, color: colors.ink, flex: 1 },
  input: { ...type.body, color: colors.ink, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: space.md, minHeight: 72, textAlignVertical: "top" },
});
