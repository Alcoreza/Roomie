import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Push reminders (expo-notifications) need two values that are not secrets:
 * - EAS project ID: from `npx eas-cli@latest init`. Set EAS_PROJECT_ID, or paste it here.
 * - Firebase config for Android: `google-services.json` in the project root, or the path in
 *   GOOGLE_SERVICES_JSON (an EAS "file" environment variable on EAS Build).
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { existsSync } = require('fs') as { existsSync: (path: string) => boolean };
const EAS_PROJECT_ID = process.env.EAS_PROJECT_ID ?? '7fda790c-2c11-4316-9be3-4896b4b7976e';
const GOOGLE_SERVICES_FILE =
  process.env.GOOGLE_SERVICES_JSON ??
  (existsSync('./google-services.json') ? './google-services.json' : undefined);

/**
 * App configuration. Only values that are safe to ship inside a mobile bundle
 * belong here or in EXPO_PUBLIC_* variables (see src/config/env.ts).
 */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'MyRoomie',
  slug: 'myroomie',
  // EAS account that owns the project (expo.dev/accounts/alcordev/projects/myroomie).
  owner: 'alcordev',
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
    // The app only uses HTTPS (standard encryption), so no export-compliance paperwork.
    config: { usesNonExemptEncryption: false },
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
    // Predictive Back stays off. When on, Android sends Back through a native path that Expo Go
    // never uses; with it on, Back in the APK jumped to Home instead of the previous screen.
    // Expo marks it experimental (default false); revisit once React Native supports it fully.
    predictiveBackGestureEnabled: false,
    // Only what a feature needs. POST_NOTIFICATIONS: payment reminders (Android 13+ asks first).
    permissions: ['android.permission.POST_NOTIFICATIONS'],
    // Libraries can add permissions of their own; none of these are used, so keep them out of
    // the release build (they also trigger extra Play Console declarations).
    blockedPermissions: [
      'android.permission.RECORD_AUDIO',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.READ_MEDIA_IMAGES',
      'android.permission.READ_MEDIA_VIDEO',
      'android.permission.READ_MEDIA_AUDIO',
    ],
    // No Android cloud backup: the sign-in session lives in app storage and must not be
    // restored onto another phone.
    allowBackup: false,
    ...(GOOGLE_SERVICES_FILE ? { googleServicesFile: GOOGLE_SERVICES_FILE } : {}),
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
    // Payment reminders (src/features/notifications).
    ['expo-notifications', { color: '#4C6EA8', defaultChannel: 'reminders' }],
  ],
  extra: {
    ...config.extra,
    ...(EAS_PROJECT_ID ? { eas: { projectId: EAS_PROJECT_ID } } : {}),
  },
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
});
