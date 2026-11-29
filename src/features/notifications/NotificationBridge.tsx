import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';

import { useSession } from '@/providers/SessionProvider';

import { usePushRegistration } from './hooks';
import { addReminderReceivedListener, addReminderTapListener } from './push';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Mounted while someone is signed in. Registers this phone for reminders, refreshes balances
 * when one arrives, and opens Balances when one is tapped. Route guards still apply: a room
 * the person isn't in shows "not found", and the server decides what they can read.
 */
export function NotificationBridge() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { selectRoom, activeRoomId } = useSession();
  usePushRegistration();

  useEffect(
    () =>
      addReminderReceivedListener(() => {
        if (activeRoomId) void queryClient.invalidateQueries({ queryKey: ['rooms', activeRoomId] });
      }),
    [queryClient, activeRoomId],
  );

  useEffect(
    () =>
      addReminderTapListener(({ roomId }) => {
        if (roomId && UUID.test(roomId) && roomId !== activeRoomId) selectRoom(roomId);
        // Let the room area mount first when the room changed.
        setTimeout(() => router.navigate('/balances'), 0);
      }),
    [router, selectRoom, activeRoomId],
  );

  return null;
}
