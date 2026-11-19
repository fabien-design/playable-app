import { Stack } from "expo-router";

import { useActivePlayer } from "@/data/hooks";
import { setPremium, usePremium } from "@/data/premium";
import { PremiumScreenContent } from "@/ui/components/PremiumScreenContent";

export default function PremiumScreen() {
  const player = useActivePlayer();
  const { isPremium } = usePremium();
  return (
    <>
      <Stack.Screen options={{ presentation: "modal", headerShown: true, title: "Premium" }} />
      <PremiumScreenContent
        isPremium={isPremium}
        onStart={() => player && setPremium(player.id, true)}
        onEnd={() => player && setPremium(player.id, false)}
      />
    </>
  );
}
