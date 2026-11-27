// Join / Leave / Cancel / Report with the confirmations and messages shared by every screen.
import { router } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";

import { cancelGroup, devSomeoneLeaves, joinGroup, leaveGroup, reportGroup, simulateGroupChange, type GroupView } from "@/data/groups";

export function useGroupActions(playerId: string | null) {
  const [reporting, setReporting] = useState<GroupView | null>(null);

  const join = (g: Pick<GroupView, "id" | "title">) => {
    if (!playerId) return;
    const r = joinGroup(g.id, playerId);
    if (!r.ok) Alert.alert("Can't join", r.error);
    else if (r.status === "going") Alert.alert("You're Going", `See you at ${g.title}.`);
    else Alert.alert("You're on the Waitlist", "This Group is full. You'll get the next free place.");
  };

  const leave = (g: Pick<GroupView, "id" | "title"> & { organizerId?: string }) => {
    if (!playerId) return;
    const organizer = g.organizerId === playerId;
    const message = organizer
      ? `${g.title}\n\nThe first Player who joined becomes the Organizer. With fewer than 2 Players left, the Group is dissolved and everyone is told.`
      : g.title;
    Alert.alert("Leave this Group?", message, [
      { text: "Stay", style: "cancel" },
      {
        text: "Leave",
        style: "destructive",
        onPress: () => {
          const r = leaveGroup(g.id, playerId);
          if (!r.ok) Alert.alert("Can't leave", r.error);
          else if (r.dissolved) Alert.alert("Group dissolved", "Not enough Players were left. Everyone was told.");
          else if (organizer) Alert.alert("You left", "Someone else is the Organizer now. Everyone was told.");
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

  /** Demo only: another Player changes the Group, so this Player gets a Notice. */
  const simulate = (g: Pick<GroupView, "id" | "organizerId">) => {
    if (!playerId) return;
    const run = (what: Parameters<typeof simulateGroupChange>[2]) => {
      const r = simulateGroupChange(g.id, playerId, what);
      Alert.alert(r.ok ? "Done" : "Demo", r.ok ? `${r.message} Check your Notices (bell, top of Groups).` : r.error);
    };
    const options =
      g.organizerId === playerId
        ? [
            { text: "Someone joins", onPress: () => run("someoneJoins") },
            { text: "Someone leaves", onPress: () => run("someoneLeaves") },
          ]
        : [
            { text: "Organizer leaves", onPress: () => run("organizerLeaves") },
            { text: "Organizer cancels", onPress: () => run("organizerCancels") },
          ];
    Alert.alert("Simulate a change (demo)", "Another Player acts on this Group.", [{ text: "Close", style: "cancel" }, ...options]);
  };

  const startGroupAt = (venueId: string) => router.push({ pathname: "/group/new", params: { venueId } });

  return { join, leave, cancel, devLeave, simulate, startGroupAt, reporting, setReporting, submitReport };
}
