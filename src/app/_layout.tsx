import {
  Nunito_700Bold,
  Nunito_800ExtraBold,
  useFonts as useNunito,
} from '@expo-google-fonts/nunito';
import {
  NunitoSans_400Regular,
  NunitoSans_600SemiBold,
  NunitoSans_700Bold,
} from '@expo-google-fonts/nunito-sans';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button } from '@/components/ui';
import { NotificationBridge } from '@/features/notifications/NotificationBridge';
import { AppProviders } from '@/providers/AppProviders';
import { useSession } from '@/providers/SessionProvider';
import { fonts, spacing, useColors } from '@/theme';

void SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { user, activeRoomId, restoring } = useSession();
  const colors = useColors();

  // Bundled Google fonts (work in Expo Go). If loading fails we fall back to the system font.
  const [fontsLoaded, fontError] = useNunito({
    Nunito_700Bold,
    Nunito_800ExtraBold,
    NunitoSans_400Regular,
    NunitoSans_600SemiBold,
    NunitoSans_700Bold,
  });
  // Keep the splash screen up while a saved sign-in is checked, so nobody sees sign-in flash.
  const ready = (fontsLoaded || !!fontError) && !restoring;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  // Route guards are for user experience only. The backend must authorise every request.
  return (
    <>
      <StatusBar style="dark" />
      {user ? <NotificationBridge /> : null}
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: 'fade_from_bottom',
        }}>
        <Stack.Screen name="index" />
        {/* Mascot playground: decorative only, no data. Development builds only, so a
            myroomie://rumi-playground link does nothing in the store app. */}
        <Stack.Protected guard={__DEV__}>
          <Stack.Screen
            name="rumi-playground"
            options={{
              headerShown: true,
              title: 'Rumi playground',
              headerTintColor: colors.primary,
              headerStyle: { backgroundColor: colors.background },
              headerShadowVisible: false,
              headerTitleStyle: { fontFamily: fonts.headingBold, color: colors.text },
            }}
          />
        </Stack.Protected>
        <Stack.Protected guard={!user}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={!!user && !activeRoomId}>
          <Stack.Screen name="(onboarding)" />
        </Stack.Protected>
        <Stack.Protected guard={!!user && !!activeRoomId}>
          <Stack.Screen name="(room)" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <AppProviders>
      <RootNavigator />
    </AppProviders>
  );
}

/** Global error boundary: shown instead of a crash. No technical details are displayed. */
export function ErrorBoundary({ retry }: { error: Error; retry: () => Promise<void> }) {
  const colors = useColors();
  return (
    <View style={[styles.boundary, { backgroundColor: colors.background }]}>
      <AppText variant="title" align="center" accessibilityRole="header">
        Something went wrong
      </AppText>
      <AppText variant="body" tone="secondary" align="center">
        Your records are safe. Try again, and restart the app if it keeps happening.
      </AppText>
      <Button title="Try again" onPress={() => void retry()} />
    </View>
  );
}

const styles = StyleSheet.create({
  boundary: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
});
