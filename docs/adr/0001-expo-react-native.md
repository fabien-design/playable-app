# Expo (React Native) for iOS and Android

We build one TypeScript codebase with Expo and Expo Router instead of native Kotlin and Swift apps. The only developer works on Windows or Ubuntu with no Mac: Expo Go lets the app run on any iPhone or Android phone by scanning a QR code, and Expo's cloud builds (EAS) can produce iOS binaries without Xcode. Kotlin would have covered Android only.

## Consequences

Any library we add must work in Expo Go (no custom native code) until we deliberately switch to a development build.
