import { Stack } from 'expo-router';

import { useColors } from '@/theme';

export default function RoomLayout() {
  const colors = useColors();
  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: colors.background },
        headerTintColor: colors.primary,
        headerBackButtonDisplayMode: 'minimal',
      }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Home' }} />
      <Stack.Screen name="expenses/meralco-new" options={{ title: 'Add Meralco load' }} />
      <Stack.Screen name="expenses/new" options={{ title: 'Add expense' }} />
      <Stack.Screen name="expenses/[expenseId]" options={{ title: 'Expense' }} />
      <Stack.Screen name="settlements/new" options={{ title: 'Record payment' }} />
      <Stack.Screen name="members" options={{ title: 'Members' }} />
      <Stack.Screen name="invites" options={{ title: 'Invite roommates' }} />
    </Stack>
  );
}
