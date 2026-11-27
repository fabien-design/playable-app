import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Tabs, useRouter } from "expo-router";
import type { ComponentProps } from "react";
import { View } from "react-native";
import type { ColorValue } from "react-native";

import { useActivePlayer } from "@/data/hooks";
import { useUnreadNoticeCount } from "@/data/notices";
import { AddTabButton } from "@/ui/components/AddTabButton";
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
  const router = useRouter();
  const unread = useUnreadNoticeCount(player?.id ?? null);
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
        options={{
          title: "Groups",
          tabBarAccessibilityLabel: unread > 0 ? `Groups, ${unread} new notices` : "Groups",
          tabBarIcon: tabIcon("account-group"),
          tabBarBadge: unread > 0 ? unread : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.no, color: colors.white, fontSize: 10 },
        }}
      />
      <Tabs.Screen
        name="add"
        listeners={{ tabPress: (e) => e.preventDefault() }}
        options={{
          title: "Add",
          tabBarAccessibilityLabel: "Add a Venue from a source",
          tabBarButton: () => (
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
              <AddTabButton onPress={() => router.push("/source/new")} />
            </View>
          ),
        }}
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
