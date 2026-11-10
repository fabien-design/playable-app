import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { getPictogram, type PictogramKey, type PictogramState } from "@/domain/catalog";
import { pictogramStateSpoken } from "@/domain/format";

import { stateStyle } from "../stateStyle";
import { colors, minTouch, space, type } from "../tokens";
import { Icon } from "./Icon";

export type PictogramSize = "lg" | "sm";

type Props = {
  pictogram: PictogramKey;
  state: PictogramState;
  /** A Yes no Player confirmed recently: drawn with a dashed ring and labelled "Yes (estimated)". */
  estimated?: boolean;
  /** `lg`: 48 pt with label (Venue sheet grid). `sm`: 36 pt, no visible label (venue card). */
  size?: PictogramSize;
  onPress?: () => void;
};

const dims: Record<PictogramSize, { circle: number; icon: number; badge: number; badgeIcon: number }> = {
  lg: { circle: 48, icon: 24, badge: 16, badgeIcon: 10 },
  sm: { circle: 36, icon: 18, badge: 14, badgeIcon: 9 },
};

const STROKE = 2;
const BADGE_RING = 2;

export function Pictogram({ pictogram, state, estimated = false, size = "lg", onPress }: Props) {
  const p = getPictogram(pictogram);
  const s = stateStyle[state];
  const d = dims[size];
  const isEstimated = state === "yes" && estimated;
  const dashed = state === "unverified" || isEstimated;
  const stateText = pictogramStateSpoken(state, { estimated: isEstimated });
  const r = (d.circle - STROKE) / 2;
  const slop = Math.max(0, Math.ceil((minTouch - d.circle) / 2));
  const badgeOuter = d.badge + BADGE_RING * 2;

  const content = (
    <>
      <View style={{ width: d.circle, height: d.circle }}>
        <Svg width={d.circle} height={d.circle} style={StyleSheet.absoluteFill}>
          <Circle
            cx={d.circle / 2}
            cy={d.circle / 2}
            r={r}
            fill={s.bg}
            stroke={s.color}
            strokeWidth={STROKE}
            strokeDasharray={dashed ? [4, 3] : undefined}
          />
        </Svg>
        <View style={styles.center}>
          <Icon name={p.icon} size={d.icon} color={s.color} />
        </View>
        <View
          style={[
            styles.badge,
            { width: badgeOuter, height: badgeOuter, borderRadius: badgeOuter / 2, backgroundColor: s.color },
          ]}
        >
          <Icon name={s.badgeIcon} size={d.badgeIcon} color={colors.white} />
        </View>
      </View>
      {size === "lg" ? (
        <Text style={styles.label} numberOfLines={2}>
          {p.label}
        </Text>
      ) : null}
    </>
  );

  const accessibilityLabel = `${p.label}: ${stateText}`;

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        hitSlop={slop}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint="Shows details and sources"
        style={styles.cell}
      >
        {content}
      </Pressable>
    );
  }
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel} style={styles.cell}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  cell: { alignItems: "center", gap: space.xs + 2 },
  center: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  badge: {
    position: "absolute",
    right: -BADGE_RING * 2,
    bottom: -BADGE_RING * 2,
    borderWidth: BADGE_RING,
    borderColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  label: { ...type.caption, color: colors.ink, textAlign: "center" },
});
