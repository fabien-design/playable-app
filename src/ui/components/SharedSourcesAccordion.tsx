import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import type { SharedSource } from "@/domain/sourceUrl";
import { colors, minTouch, radius, space, type } from "@/ui/tokens";

import { Icon } from "./Icon";

function host(url: string): string {
  try {
    return new URL(url.includes("://") ? url : `https://${url}`).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function SharedSourcesAccordion({ sources }: { sources: readonly SharedSource[] }) {
  const [open, setOpen] = useState(false);
  const title = `Shared sources (${sources.length})`;
  return (
    <View style={styles.box}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((o) => !o)}
        style={styles.header}
      >
        <Text style={styles.title}>{title}</Text>
        <Icon name={open ? "chevron-up" : "chevron-down"} size={24} color={colors.ink} />
      </Pressable>
      {open ? (
        <View style={styles.body}>
          <Text style={styles.caption}>Pages Sport Near Me already read, found by the team or shared by Players.</Text>
          {sources.length === 0 ? (
            <Text style={styles.caption}>No shared sources yet.</Text>
          ) : (
            sources.map((s) => (
              <View key={s.url} style={styles.item}>
                <Text style={styles.name}>{s.name}</Text>
                <Text style={styles.caption}>{host(s.url)}</Text>
              </View>
            ))
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line },
  header: {
    minHeight: minTouch,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  title: { ...type.small, color: colors.ink, flex: 1 },
  body: { paddingHorizontal: space.md, paddingBottom: space.md, gap: space.sm },
  item: { gap: 2 },
  name: { ...type.small, color: colors.ink },
  caption: { ...type.small, color: colors.ink },
});
