import { MaterialCommunityIcons } from "@expo/vector-icons";
import type { ComponentProps } from "react";

export type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

type Props = { name: string; size?: number; color: string };

/**
 * MaterialCommunityIcons by name. Names come from src/domain/catalog.ts (checked by its tests).
 * Decorative: the text label next to it carries the meaning.
 */
export function Icon({ name, size = 20, color }: Props) {
  return (
    <MaterialCommunityIcons
      name={name as IconName}
      size={size}
      color={color}
      accessible={false}
      importantForAccessibility="no"
    />
  );
}
