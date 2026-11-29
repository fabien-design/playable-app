# Android APK with EAS Build, iOS stays in Expo Go

Date: 2026-11-29. Status: accepted. Builds on ADR-0001 (Expo) and ADR-0002 (maps).

## Decision

- **Android**: coworkers install a real APK built in the cloud with EAS Build, profile `preview` in `eas.json` (`distribution: internal`, `buildType: apk`). Command: `eas build -p android --profile preview`. EAS gives a link and a QR code to download the APK.
- **iOS**: stays in **Expo Go** (App Store). No Apple Developer account, no TestFlight, no ad hoc build.
- The app stays Expo Go compatible (CLAUDE.md hard rule), so the same code runs in both.

## Consequences

- A standalone Android build needs a **Google Maps SDK for Android API key** (Expo Go ships its own). It is passed through `app.config.ts` to the `react-native-maps` config plugin from the env var `GOOGLE_MAPS_ANDROID_API_KEY`. It is a plain API key, not a Map ID (Map IDs stay forbidden). Restrict it in Google Cloud to package `com.playable.demo` and the EAS signing SHA-1.
- `.env` is git-ignored, so EAS does not upload it. Every variable the build needs (`EXPO_PUBLIC_GEMINI_API_KEY`, `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, optional Gemini models, `GOOGLE_MAPS_ANDROID_API_KEY`) is stored as an EAS environment variable in the `preview` environment. `SUPABASE_SECRET_KEY` is never added.
- The Gemini key ends up inside the APK, as it already did in Expo Go (ADR-0006): share the APK only with coworkers.
- Android `versionCode` is managed by EAS (`appVersionSource: remote`, `autoIncrement`), so a new APK installs over the old one.
