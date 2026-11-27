import { Stack } from 'expo-router';

import { useColors } from '@/theme';

export default function OnboardingLayout() {
  const colors = useColors();
  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: colors.background },
        headerTintColor: colors.primary,
        headerBackButtonDisplayMode: 'minimal',
      }}>
      <Stack.Screen name="room-choice" options={{ headerShown: false, title: 'Your rooms' }} />
      <Stack.Screen name="create-room" options={{ title: 'Create a room' }} />
      <Stack.Screen name="join-room" options={{ title: 'Join a room' }} />
    </Stack>
  );
}
