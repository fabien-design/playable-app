import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import type { ComponentProps } from "react";
import type { ColorValue } from "react-native";

import { useActivePlayer } from "@/data/hooks";
import { colors } from "@/ui/tokens";

type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

function tabIcon(name: IconName) {
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <MaterialCommunityIcons name={name} color={typeof color === "string" ? color : colors.inkMuted} size={size} />;
  }
  return TabIcon;
}

export default function TabsLayout() {
  const player = useActivePlayer();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.navy700,
        tabBarInactiveTintColor: colors.inkMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Map", tabBarAccessibilityLabel: "Map", tabBarIcon: tabIcon("map-marker-radius") }}
      />
      <Tabs.Screen
        name="groups"
        options={{ title: "Groups", tabBarAccessibilityLabel: "Groups", tabBarIcon: tabIcon("account-group") }}
      />
      <Tabs.Screen
        name="give"
        options={{ title: "Give", tabBarAccessibilityLabel: "Give", tabBarIcon: tabIcon("heart") }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarAccessibilityLabel: player ? `Profile, ${player.points} points` : "Profile",
          tabBarIcon: tabIcon("account"),
          // Points balance on the tab (Slice 4).
          tabBarBadge: player ? player.points : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.navy700, color: colors.white, fontSize: 10 },
        }}
      />
    </Tabs>
  );
}
