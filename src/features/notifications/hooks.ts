import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { notificationRepository, type ReminderCooldown, type ReminderResult } from '@/data';
import type { ID } from '@/domain/models';
import { useSession } from '@/providers/SessionProvider';

import { balanceKeys, notificationKeys } from '../queryKeys';
import { getPushPermission, getPushToken, requestPushPermission } from './push';
import type { PushPermission } from './push.types';

/** The token this phone registered for the signed-in person, so sign-out can remove it. */
let registeredToken: string | null = null;
let registeredFor: string | null = null;

/** Saves this phone's push token for `userId` when notifications are allowed. Never prompts. */
async function registerThisDevice(userId: ID): Promise<boolean> {
  const device = await getPushToken();
  if (!device) return false;
  const key = `${userId}:${device.token}`;
  if (registeredFor === key) return true;
  await notificationRepository.registerDevice(device);
  registeredToken = device.token;
  registeredFor = key;
  return true;
}

/** Best effort, before signing out: the next person on this phone must not get your reminders. */
export async function unregisterThisDevice(): Promise<void> {
  const token = registeredToken;
  registeredToken = null;
  registeredFor = null;
  if (!token) return;
  try {
    await notificationRepository.unregisterDevice(token);
  } catch {
    // Offline: the server moves the token to whoever signs in on this phone next.
  }
}

/** The phone's notification permission, refreshed when the app comes back to the foreground. */
export function usePushPermission() {
  const [permission, setPermission] = useState<PushPermission | null>(null);
  const refresh = useCallback(async () => {
    const next = await getPushPermission();
    setPermission(next);
    return next;
  }, []);
  useEffect(() => {
    let active = true;
    const load = () =>
      void getPushPermission().then((next) => {
        if (active) setPermission(next);
      });
    load();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') load();
    });
    return () => {
      active = false;
      sub.remove();
    };
  }, []);
  return { permission, refresh, setPermission };
}

/**
 * Keeps this phone registered while someone is signed in: at sign-in, at launch and when the
 * app returns to the foreground (in case notifications were turned on in phone settings).
 */
export function usePushRegistration() {
  const { user } = useSession();
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    const attempt = () => void registerThisDevice(userId).catch(() => undefined);
    attempt();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') attempt();
    });
    return () => sub.remove();
  }, [userId]);
}

export function useNotificationSettings() {
  const { user } = useSession();
  return useQuery({
    queryKey: notificationKeys.settings(user?.id ?? 'signed-out'),
    queryFn: notificationRepository.getSettings,
    enabled: !!user,
  });
}

export function useSetRemindersMuted() {
  const { user } = useSession();
  const queryClient = useQueryClient();
  const key = notificationKeys.settings(user?.id ?? 'signed-out');
  return useMutation({
    mutationFn: (muted: boolean) => notificationRepository.setRemindersMuted(muted),
    // The switch moves at once; it moves back if the server says no.
    onMutate: async (muted) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<{ remindersMuted: boolean }>(key);
      queryClient.setQueryData(key, { remindersMuted: muted });
      return { previous };
    },
    onError: (_error, _muted, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
}

/**
 * Turns reminders on: asks for the phone's permission if it hasn't been asked yet, registers
 * the phone and unmutes. Returns the permission so the caller can explain a "denied".
 */
export function useEnableReminders() {
  const { user } = useSession();
  const setMuted = useSetRemindersMuted();
  return useMutation({
    mutationFn: async (): Promise<PushPermission> => {
      let permission = await getPushPermission();
      if (permission === 'undetermined') permission = await requestPushPermission();
      if (permission === 'granted' && user) await registerThisDevice(user.id);
      await setMuted.mutateAsync(false);
      return permission;
    },
  });
}

export function useReminderCooldowns(roomId: ID) {
  return useQuery({
    queryKey: notificationKeys.cooldowns(roomId),
    queryFn: () => notificationRepository.listReminderCooldowns(roomId),
    // Cheap, and keeps "Reminded" honest when the 20 hours pass while the screen is open.
    refetchInterval: 5 * 60_000,
  });
}

export function useSendReminder(roomId: ID) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (toMemberId: ID) => notificationRepository.sendReminder({ roomId, toMemberId }),
    onSuccess: (result: ReminderResult, toMemberId) => {
      if (result.nextAllowedAt) {
        const nextAllowedAt = result.nextAllowedAt;
        queryClient.setQueryData<ReminderCooldown[]>(notificationKeys.cooldowns(roomId), (old) => [
          ...(old ?? []).filter((c) => c.toMemberId !== toMemberId),
          { toMemberId, nextAllowedAt },
        ]);
      }
      // They paid in the meantime: show the fresh balance.
      if (result.status === 'nothing_owed') {
        void queryClient.invalidateQueries({ queryKey: balanceKeys.room(roomId) });
      }
    },
  });
}

/** True for members whose reminder is still cooling down. Re-evaluates when one expires. */
export function useRemindedSet(cooldowns: ReminderCooldown[] | undefined): Set<ID> {
  const [now, setNow] = useState(() => Date.now());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    const next = Math.min(
      ...(cooldowns ?? []).map((c) => Date.parse(c.nextAllowedAt)).filter((t) => t > now),
    );
    if (Number.isFinite(next)) {
      // setTimeout caps at ~24 days; cooldowns are 20 hours.
      timer.current = setTimeout(() => setNow(Date.now()), Math.max(next - Date.now(), 0) + 500);
    }
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [cooldowns, now]);
  return new Set(
    (cooldowns ?? []).filter((c) => Date.parse(c.nextAllowedAt) > now).map((c) => c.toMemberId),
  );
}
