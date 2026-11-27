import BottomSheet, { BottomSheetBackdrop, BottomSheetScrollView, type BottomSheetBackdropProps } from "@gorhom/bottom-sheet";
import React, { useCallback } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions } from "react-native";

import { colors, minTouch, radius, space } from "../tokens";

type Props = {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** Height of the bottom tab bar, so the last filters and Done are never hidden behind it. */
  bottomInset?: number;
};

export function FilterDrawer({ open, onClose, children, bottomInset = 0 }: Props) {
  const { height } = useWindowDimensions();
  const backdrop = useCallback(
    (p: BottomSheetBackdropProps) => <BottomSheetBackdrop {...p} appearsOnIndex={0} disappearsOnIndex={-1} pressBehavior="close" />,
    [],
  );
  return (
    <BottomSheet
      index={open ? 0 : -1}
      enableDynamicSizing
      maxDynamicContentSize={Math.round(height * 0.8)}
      enablePanDownToClose
      onClose={onClose}
      backdropComponent={backdrop}
      backgroundStyle={styles.bg}
      handleIndicatorStyle={styles.handle}
    >
      <BottomSheetScrollView contentContainerStyle={{ paddingBottom: bottomInset + space.xl }}>
        {children}
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Done" accessibilityHint="Closes the filters" style={styles.done}>
          <Text style={styles.doneText}>Done</Text>
        </Pressable>
      </BottomSheetScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  bg: { backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl },
  handle: { backgroundColor: colors.line, width: 40 },
  done: { minHeight: minTouch, marginHorizontal: space.lg, marginTop: space.md, borderRadius: radius.pill, backgroundColor: colors.navy700, alignItems: "center", justifyContent: "center" },
  doneText: { color: "#FFFFFF", fontWeight: "700", fontSize: 16 },
});
