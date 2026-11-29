import type { ConfigContext, ExpoConfig } from 'expo/config';

// Extends app.json. Only adds the Google Maps key for the Android APK built with EAS (ADR-0027).
// Expo Go does not need it. The key comes from the environment, never from git.
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  plugins: [
    ...(config.plugins ?? []),
    [
      'react-native-maps',
      { androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_ANDROID_API_KEY },
    ],
  ],
});
