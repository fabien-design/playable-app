import BottomSheet, { BottomSheetBackdrop, BottomSheetView, type BottomSheetBackdropProps } from "@gorhom/bottom-sheet";
import React, { useCallback } from "react";
import { Platform, Pressable, StyleSheet, Text } from "react-native";

import { colors, minTouch, radius, space } from "../tokens";

type Props = { open: boolean; onClose: () => void; children: React.ReactNode };

export function FilterDrawer({ open, onClose, children }: Props) {
  const backdrop = useCallback(
    (p: BottomSheetBackdropProps) => <BottomSheetBackdrop {...p} appearsOnIndex={0} disappearsOnIndex={-1} pressBehavior="close" />,
    [],
  );
  return (
    <BottomSheet
      index={open ? 0 : -1}
      enableDynamicSizing
      enablePanDownToClose
      onClose={onClose}
      backdropComponent={backdrop}
      backgroundStyle={styles.bg}
      handleIndicatorStyle={styles.handle}
    >
      <BottomSheetView style={{ paddingBottom: Platform.OS === "ios" ? space.xl : space.lg }}>
        {children}
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Done" accessibilityHint="Closes the filters" style={styles.done}>
          <Text style={styles.doneText}>Done</Text>
        </Pressable>
      </BottomSheetView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  bg: { backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl },
  handle: { backgroundColor: colors.line, width: 40 },
  done: { minHeight: minTouch, marginHorizontal: space.lg, marginTop: space.md, borderRadius: radius.pill, backgroundColor: colors.navy700, alignItems: "center", justifyContent: "center" },
  doneText: { color: "#FFFFFF", fontWeight: "700", fontSize: 16 },
});
