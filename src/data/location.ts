// The Player's position, asked once with expo-location. Never stored, never sent anywhere.
import * as Location from "expo-location";
import { useEffect, useState } from "react";

import { BOSTON_CENTER, isNearBoston, type LatLng } from "@/domain/distance";

export type PlayerLocation = {
  /** Where distances are measured from: the Player if in the demo area, else downtown Boston. */
  origin: LatLng;
  /** The Player's own position is used (permission granted and in the Boston area). */
  usingDevice: boolean;
  status: "pending" | "granted" | "denied" | "far";
};

export function usePlayerLocation(): PlayerLocation {
  const [state, setState] = useState<PlayerLocation>({ origin: BOSTON_CENTER, usingDevice: false, status: "pending" });

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") {
          if (alive) setState({ origin: BOSTON_CENTER, usingDevice: false, status: "denied" });
          return;
        }
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        const here = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        // Outside Massachusetts (or the emulator's default spot), keep the demo centered on Boston.
        if (!alive) return;
        if (isNearBoston(here)) setState({ origin: here, usingDevice: true, status: "granted" });
        else setState({ origin: BOSTON_CENTER, usingDevice: false, status: "far" });
      } catch {
        if (alive) setState({ origin: BOSTON_CENTER, usingDevice: false, status: "denied" });
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  return state;
}
