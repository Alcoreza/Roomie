import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button } from '@/components/ui';
import { AppProviders } from '@/providers/AppProviders';
import { useSession } from '@/providers/SessionProvider';
import { spacing, useColors, useIsDark } from '@/theme';

void SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { user, activeRoomId } = useSession();
  const colors = useColors();
  const isDark = useIsDark();

  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);

  // Route guards are for user experience only. The backend must authorise every request.
  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}>
        <Stack.Screen name="index" />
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
