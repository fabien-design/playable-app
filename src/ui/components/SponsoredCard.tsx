import { StyleSheet, Text, View } from "react-native";

import { colors, radius, space, type } from "../tokens";
import { Icon } from "./Icon";

type Props = { title: string; body: string; sponsorName: string };

export function SponsoredCard({ title, body, sponsorName }: Props) {
  return (
    <View style={styles.card} accessible accessibilityLabel={`Sponsored: ${title}, by ${sponsorName}`}>
      <View style={styles.label}>
        <Icon name="bullhorn-outline" size={14} color={colors.inkMuted} />
        <Text style={styles.labelText}>Sponsored</Text>
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
      <Text style={styles.by}>{`by ${sponsorName}`}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: space.md, gap: space.xs, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  label: { flexDirection: "row", alignItems: "center", gap: space.xs },
  labelText: { ...type.caption, fontWeight: "700", color: colors.inkMuted },
  title: { ...type.body, fontWeight: "700", color: colors.ink },
  body: { ...type.small, color: colors.ink },
  by: { ...type.caption, color: colors.inkMuted },
});
