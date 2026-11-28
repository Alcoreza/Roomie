import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * App configuration. Only values that are safe to ship inside a mobile bundle
 * belong here or in EXPO_PUBLIC_* variables (see src/config/env.ts).
 */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'MyRoomie',
  slug: 'myroomie',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'myroomie',
  // One light theme only (product decision 2026-11-28).
  userInterfaceStyle: 'light',
  ios: {
    icon: './assets/expo.icon',
    // Placeholder identifier: confirm before the first store upload; it cannot change afterwards.
    bundleIdentifier: 'com.myroomie.app',
    // iPad gets the same centred, width-capped layout as phones.
    supportsTablet: true,
  },
  android: {
    // Placeholder identifier: confirm before the first Play Store upload; it cannot change afterwards.
    package: 'com.myroomie.app',
    adaptiveIcon: {
      backgroundColor: '#E8EDFB',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    // Android 14+ predictive Back: users see where Back will take them.
    predictiveBackGestureEnabled: true,
    // The prototype needs no device permissions. Keep this list empty until a feature needs one.
    permissions: [],
  },
  web: {
    output: 'single',
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#2F54D0',
        image: './assets/images/splash-icon.png',
        imageWidth: 76,
      },
    ],
    '@react-native-community/datetimepicker',
    // Stores the Supabase sign-in session on the device (src/data/supabase/client.ts).
    'expo-sqlite',
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
});
