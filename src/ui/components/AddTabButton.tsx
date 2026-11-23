import { Pressable } from "react-native";

import { colors } from "../tokens";
import { Icon } from "./Icon";

export function AddTabButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Add a Venue from a source"
      style={{
        width: 52,
        height: 52,
        borderRadius: 26,
        backgroundColor: colors.navy700,
        alignItems: "center",
        justifyContent: "center",
        marginTop: -12,
      }}
    >
      <Icon name="plus" size={28} color={colors.white} />
    </Pressable>
  );
}
