// Runs migrations, then seeds on first launch, before showing any screen.
import { migrate } from "drizzle-orm/expo-sqlite/migrator";
import { useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { db } from "@/db/client";
import migrations from "@/db/migrations/migrations";
import { ensureSeeded } from "@/db/seed";
import { colors, space, type } from "@/ui/tokens";

type Status = { kind: "loading" } | { kind: "ready" } | { kind: "error"; message: string };

export function DatabaseProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>({ kind: "loading" });

  useEffect(() => {
    let alive = true;
    migrate(db, migrations)
      .then(() => {
        ensureSeeded(db);
        if (alive) setStatus({ kind: "ready" });
      })
      .catch((e: unknown) => {
        if (alive) setStatus({ kind: "error", message: e instanceof Error ? e.message : String(e) });
      });
    return () => {
      alive = false;
    };
  }, []);

  if (status.kind === "error") {
    return (
      <View style={styles.center} accessibilityRole="alert">
        <Text style={styles.title}>The demo database could not start</Text>
        <Text style={styles.body}>{status.message}</Text>
      </View>
    );
  }
  if (status.kind === "loading") {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.navy700} accessibilityLabel="Loading demo data" />
      </View>
    );
  }
  return <>{children}</>;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: space.xl,
    gap: space.sm,
    backgroundColor: colors.canvas,
  },
  title: { ...type.h2, color: colors.ink, textAlign: "center" },
  body: { ...type.small, color: colors.inkMuted, textAlign: "center" },
});
