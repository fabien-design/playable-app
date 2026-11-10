import { StyleSheet, View } from "react-native";
import Svg, { Circle, G, Line, Path, Rect } from "react-native-svg";

import type { Illustration } from "@/data/venues";

import { colors } from "../tokens";

// Viewbox 400 × 220. Court lines in white at low opacity, as in the mockup header.
const STROKE = { stroke: colors.white, strokeOpacity: 0.32, strokeWidth: 2, fill: "none" } as const;

function BasketballCourt() {
  return (
    <G {...STROKE}>
      <Rect x={20} y={20} width={360} height={180} />
      <Line x1={200} y1={20} x2={200} y2={200} />
      <Circle cx={200} cy={110} r={28} />
      <Rect x={20} y={80} width={70} height={60} />
      <Rect x={310} y={80} width={70} height={60} />
      <Path d="M20 40 H50 A80 70 0 0 1 50 180 H20" />
      <Path d="M380 40 H350 A80 70 0 0 0 350 180 H380" />
    </G>
  );
}

function TennisCourt() {
  return (
    <G {...STROKE}>
      <Rect x={30} y={30} width={340} height={160} />
      <Line x1={30} y1={50} x2={370} y2={50} />
      <Line x1={30} y1={170} x2={370} y2={170} />
      <Line x1={200} y1={24} x2={200} y2={196} strokeWidth={3} />
      <Line x1={115} y1={50} x2={115} y2={170} />
      <Line x1={285} y1={50} x2={285} y2={170} />
      <Line x1={115} y1={110} x2={285} y2={110} />
    </G>
  );
}

function Field() {
  return (
    <G {...STROKE}>
      <Rect x={20} y={20} width={360} height={180} />
      <Line x1={200} y1={20} x2={200} y2={200} />
      <Circle cx={200} cy={110} r={30} />
      <Rect x={20} y={65} width={55} height={90} />
      <Rect x={325} y={65} width={55} height={90} />
      <Rect x={20} y={90} width={20} height={40} />
      <Rect x={360} y={90} width={20} height={40} />
    </G>
  );
}

function Track() {
  return (
    <G {...STROKE}>
      <Rect x={20} y={20} width={360} height={180} rx={90} />
      <Rect x={40} y={40} width={320} height={140} rx={70} />
      <Rect x={60} y={60} width={280} height={100} rx={50} />
      <Line x1={200} y1={20} x2={200} y2={60} />
    </G>
  );
}

function Pool() {
  const lanes = [55, 90, 125, 160];
  return (
    <G {...STROKE}>
      <Rect x={20} y={20} width={360} height={180} rx={8} />
      {lanes.map((y) => (
        <Line key={y} x1={20} y1={y + 2} x2={380} y2={y + 2} strokeDasharray="8 6" />
      ))}
      <Line x1={60} y1={20} x2={60} y2={200} />
      <Line x1={340} y1={20} x2={340} y2={200} />
    </G>
  );
}

function Gym() {
  return (
    <G {...STROKE}>
      <Rect x={20} y={20} width={360} height={180} />
      <Line x1={200} y1={20} x2={200} y2={200} />
      <Circle cx={200} cy={110} r={24} />
      <Rect x={20} y={85} width={55} height={50} />
      <Rect x={325} y={85} width={55} height={50} />
      {[60, 100, 140, 180].map((y) => (
        <Line key={y} x1={20} y1={y} x2={380} y2={y} strokeOpacity={0.1} />
      ))}
    </G>
  );
}

const DRAWINGS: Record<Illustration, () => React.JSX.Element> = {
  basketball_court: BasketballCourt,
  tennis_court: TennisCourt,
  field: Field,
  track: Track,
  pool: Pool,
  gym: Gym,
};

/** Venue sheet header: a line drawing of the court on navy900. Decorative. */
export function VenueIllustration({ kind, height = 240 }: { kind: Illustration; height?: number }) {
  const Drawing = DRAWINGS[kind];
  return (
    <View style={[styles.base, { height }]} accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice">
        <Drawing />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { backgroundColor: colors.navy900, overflow: "hidden" },
});
