# Native maps with a tilted 3D camera, not a custom map engine

The map uses `react-native-maps`: Google Maps on Android and Apple Maps on iOS, with a tilted camera and 3D buildings for the "Google Earth" feel. The mockups suggest a fully custom flat style (MapLibre would match it on both platforms), but MapLibre does not run in Expo Go (see ADR-0001), and true photorealistic 3D tiles are not available for free in React Native. Mobile Google Maps loads are free and unlimited as long as we style the map with a local JSON style (`customMapStyle`) and never use a cloud Map ID, which is billed per load.

## Consequences

- iOS and Android will look different: Apple Maps can barely be restyled.
- Never add a `googleMapId` without checking billing first.
- A Google Maps API key is needed for standalone Android builds; Expo Go works without our own key.
