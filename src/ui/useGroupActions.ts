// Join / Leave / Cancel / Report with the confirmations and messages shared by every screen.
import { router } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";

import { cancelGroup, devSomeoneLeaves, joinGroup, leaveGroup, reportGroup, type GroupView } from "@/data/groups";

export function useGroupActions(playerId: string | null) {
  const [reporting, setReporting] = useState<GroupView | null>(null);

  const join = (g: Pick<GroupView, "id" | "title">) => {
    if (!playerId) return;
    const r = joinGroup(g.id, playerId);
    if (!r.ok) Alert.alert("Can't join", r.error);
    else if (r.status === "going") Alert.alert("You're Going", `See you at ${g.title}.`);
    else Alert.alert("You're on the Waitlist", "This Group is full. You'll get the next free place.");
  };

  const leave = (g: Pick<GroupView, "id" | "title">) => {
    if (!playerId) return;
    Alert.alert("Leave this Group?", g.title, [
      { text: "Stay", style: "cancel" },
      {
        text: "Leave",
        style: "destructive",
        onPress: () => {
          const r = leaveGroup(g.id, playerId);
          if (!r.ok) Alert.alert("Can't leave", r.error);
        },
      },
    ]);
  };

  const cancel = (g: Pick<GroupView, "id" | "title">) => {
    if (!playerId) return;
    Alert.alert("Cancel this Group?", `${g.title} will disappear for everyone.`, [
      { text: "Keep it", style: "cancel" },
      {
        text: "Cancel group",
        style: "destructive",
        onPress: () => {
          const r = cancelGroup(g.id, playerId);
          if (!r.ok) Alert.alert("Can't cancel", r.error);
        },
      },
    ]);
  };

  const submitReport = (reason: string, note: string) => {
    if (!playerId || !reporting) return;
    reportGroup(reporting.id, playerId, reason, note);
    Alert.alert("Thanks", "A moderator will review this report.");
  };

  const devLeave = (g: Pick<GroupView, "id">) => {
    if (!playerId) return;
    const r = devSomeoneLeaves(g.id, playerId);
    if (!r.ok) Alert.alert("Dev", r.error);
    else if (r.promotedPlayerId === playerId) Alert.alert("A place opened", "You moved from the Waitlist to Going.");
  };

  const startGroupAt = (venueId: string) => router.push({ pathname: "/group/new", params: { venueId } });

  return { join, leave, cancel, devLeave, startGroupAt, reporting, setReporting, submitReport };
}
