import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, type ReactNode } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { syncCatalogInBackground } from "@/data/catalogSync";
import { DatabaseProvider } from "@/data/DatabaseProvider";
import { AdProvider } from "@/ui/ads/AdProvider";

// Mounted only once the database is ready (after migrate + seed); sync runs in the background.
function CatalogSync({ children }: { children: ReactNode }) {
  useEffect(() => {
    syncCatalogInBackground();
  }, []);
  return <>{children}</>;
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar style="dark" />
      <DatabaseProvider>
        <CatalogSync>
          <AdProvider>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="venue/[id]" />
            <Stack.Screen name="group/new" options={{ presentation: "modal", headerShown: true, title: "Start a group" }} />
            <Stack.Screen name="checkin/[venueId]" options={{ presentation: "modal", headerShown: true, title: "I played here" }} />
            <Stack.Screen name="source/new" options={{ presentation: "modal", headerShown: true, title: "Add from a source" }} />
            <Stack.Screen name="correction/[venueId]" options={{ presentation: "modal", headerShown: true, title: "Report a problem" }} />
            <Stack.Screen name="notices" options={{ presentation: "modal", headerShown: true, title: "Notices" }} />
            <Stack.Screen name="dev/components" options={{ headerShown: true, title: "Components (dev)" }} />
            <Stack.Screen name="dev/ai-log" options={{ headerShown: true, title: "AI log (dev)" }} />
          </Stack>
          </AdProvider>
        </CatalogSync>
      </DatabaseProvider>
    </GestureHandlerRootView>
  );
}
