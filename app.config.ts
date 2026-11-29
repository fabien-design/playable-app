import type { ConfigContext, ExpoConfig } from 'expo/config';

// Extends app.json with settings that only matter for the Android APK built with EAS (ADR-0027).
// Expo Go ignores them.
//
// R8 (release minification) renames WorkManager's Room database, which react-native-maps pulls in.
// Room finds it by name at startup, so the APK crashed instantly with
// "Failed to create an instance of class androidx.work.impl.WorkDatabase". Keep Room databases.
const proguardRules = `
-keep class * extends androidx.room.RoomDatabase { *; }
-keep class androidx.work.impl.WorkDatabase { *; }
-keep class androidx.work.impl.WorkDatabase_Impl { *; }
`;

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  plugins: [
    ...(config.plugins ?? []),
    // The Maps key comes from the environment, never from git.
    [
      'react-native-maps',
      { androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_ANDROID_API_KEY },
    ],
    ['expo-build-properties', { android: { extraProguardRules: proguardRules } }],
  ],
});
