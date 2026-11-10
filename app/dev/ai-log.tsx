// Hidden dev route: the last 50 AI calls and searches (newest first). The API key is never logged.
import { Stack } from "expo-router";
import { FlatList, Platform, Pressable, StyleSheet, Text, View } from "react-native";

import { clearAiLog, useAiLog, type LogEntry } from "@/data/aiLog";
import { formatTime } from "@/domain/hours";
import { nyParts } from "@/domain/time";
import { colors, minTouch, radius, space, type } from "@/ui/tokens";

function time(iso: string) {
  const p = nyParts(new Date(iso));
  return formatTime(p.hour * 60 + p.minute);
}

function Entry({ e }: { e: LogEntry }) {
  const isError = e.kind === "ai-call" && e.outcome === "error";
  const title =
    e.kind === "ai-call"
      ? `AI call · ${e.outcome}${e.httpStatus ? ` · HTTP ${e.httpStatus}` : ""} · ${e.durationMs} ms · ${e.attempts} attempt(s)`
      : `Search · ${e.parser === "ai" ? "Understood by AI" : "Understood offline"}${e.fallbackReason ? ` (${e.fallbackReason})` : ""} · ${e.durationMs} ms`;
  return (
    <View style={[styles.entry, isError && styles.entryError]} accessible accessibilityLabel={`${title}. Sentence: ${e.sentence}`}>
      <Text style={styles.time}>
        {time(e.at)}
        {e.kind === "ai-call" ? ` · ${e.model}` : ""}
      </Text>
      <Text style={[styles.title, isError && { color: colors.noText }]}>{title}</Text>
      <Text style={styles.sentence}>“{e.sentence}”</Text>
      {e.kind === "ai-call" && e.modelsTried && e.modelsTried.length > 1 ? (
        <Text style={styles.mono}>tried: {e.modelsTried.join(" → ")}</Text>
      ) : null}
      {e.kind === "ai-call" && (e.redacted || e.truncated) ? (
        <Text style={styles.mono}>
          {[e.redacted ? "personal data removed before sending" : null, e.truncated ? "cut to 200 characters" : null].filter(Boolean).join(" · ")}
        </Text>
      ) : null}
      {e.kind === "ai-call" && e.error ? <Text style={styles.mono}>error: {e.error}</Text> : null}
      {e.kind === "ai-call" && e.rawAnswer ? <Text style={styles.mono}>raw: {e.rawAnswer}</Text> : null}
      {e.filters ? <Text style={styles.mono}>filters: {JSON.stringify(e.filters)}</Text> : null}
    </View>
  );
}

export default function AiLogScreen() {
  const log = useAiLog();
  return (
    <>
      <Stack.Screen
        options={{
          headerShown: true,
          title: "AI log (dev)",
          headerRight: () => (
            <Pressable onPress={clearAiLog} accessibilityRole="button" accessibilityLabel="Clear the AI log" style={styles.clear}>
              <Text style={styles.clearText}>Clear</Text>
            </Pressable>
          ),
        }}
      />
      <FlatList
        style={styles.screen}
        contentContainerStyle={styles.content}
        data={log as LogEntry[]}
        keyExtractor={(e) => String(e.id)}
        renderItem={({ item }) => <Entry e={item} />}
        ListEmptyComponent={<Text style={styles.empty}>No AI call yet. Run a search on the Map.</Text>}
      />
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.md },
  entry: { backgroundColor: colors.surface, borderRadius: radius.md, padding: space.md, gap: 4, borderLeftWidth: 4, borderLeftColor: colors.navy700 },
  entryError: { borderLeftColor: colors.no },
  time: { ...type.caption, color: colors.inkMuted },
  title: { ...type.small, fontWeight: "700", color: colors.ink },
  sentence: { ...type.small, color: colors.ink },
  mono: { ...type.caption, color: colors.inkMuted, fontFamily: Platform.select({ ios: "Menlo", default: "monospace" }) },
  empty: { ...type.body, color: colors.inkMuted, textAlign: "center", marginTop: space.xl },
  clear: { minHeight: minTouch, minWidth: minTouch, justifyContent: "center", alignItems: "center" },
  clearText: { ...type.body, color: colors.navy700, fontWeight: "600" },
});
