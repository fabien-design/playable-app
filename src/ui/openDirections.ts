// Opens the native maps app with the Venue as destination (Apple Maps on iOS, Google Maps on Android).
import * as Linking from "expo-linking";
import { Platform } from "react-native";

import { directionsUrl, type DirectionsTarget } from "@/domain/venueText";

export async function openDirections(dest: { lat: number; lng: number; name: string }): Promise<void> {
  const order: DirectionsTarget[] =
    Platform.OS === "ios" ? ["ios", "web"] : Platform.OS === "android" ? ["android", "android-fallback", "web"] : ["web"];
  for (const target of order) {
    try {
      await Linking.openURL(directionsUrl(target, dest));
      return;
    } catch {
      // Try the next way (e.g. Google Maps not installed → geo: → browser).
    }
  }
}
