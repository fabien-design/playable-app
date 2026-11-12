import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { DatabaseProvider } from "@/data/DatabaseProvider";

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar style="dark" />
      <DatabaseProvider>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="venue/[id]" />
          <Stack.Screen name="group/new" options={{ presentation: "modal", headerShown: true, title: "Start a group" }} />
          <Stack.Screen name="checkin/[venueId]" options={{ presentation: "modal", headerShown: true, title: "I played here" }} />
          <Stack.Screen name="source/new" options={{ presentation: "modal", headerShown: true, title: "Add from a source" }} />
          <Stack.Screen name="correction/[venueId]" options={{ presentation: "modal", headerShown: true, title: "Report a problem" }} />
          <Stack.Screen name="dev/components" options={{ headerShown: true, title: "Components (dev)" }} />
          <Stack.Screen name="dev/ai-log" options={{ headerShown: true, title: "AI log (dev)" }} />
        </Stack>
      </DatabaseProvider>
    </GestureHandlerRootView>
  );
}
