// Local Google Maps style for Android (`customMapStyle`): free, unlike a cloud Map ID (ADR-0002).
// Light grey-blue land, white roads, blue water, green parks, no POI labels, no transit.
import type { MapStyleElement } from "react-native-maps";

import { colors } from "./tokens";

export const mapStyle: MapStyleElement[] = [
  { elementType: "geometry", stylers: [{ color: "#E9EEF3" }] },
  { elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  { elementType: "labels.text.fill", stylers: [{ color: colors.inkMuted }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#F5F8FA" }] },
  { featureType: "administrative.land_parcel", stylers: [{ visibility: "off" }] },
  { featureType: "poi", elementType: "labels", stylers: [{ visibility: "off" }] },
  { featureType: "poi.business", stylers: [{ visibility: "off" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: colors.park }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#FFFFFF" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#DDE4EB" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#FFFFFF" }] },
  { featureType: "road.highway", elementType: "geometry.stroke", stylers: [{ color: "#D3DCE5" }] },
  { featureType: "road", elementType: "labels.text.fill", stylers: [{ color: "#8A96A3" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: colors.water }] },
  { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#5B87A8" }] },
];
