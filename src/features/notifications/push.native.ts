import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
// Named imports: the import plugin can't see these enums through the namespace re-exports.
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import { Linking, Platform } from 'react-native';

import type { PushPermission, ReminderTap } from './push.types';

/**
 * Thin wrapper around expo-notifications (Android and iOS). Screens use the hooks in
 * ./hooks.ts; nothing here asks for permission on its own.
 */

export const REMINDER_CHANNEL_ID = 'reminders';
const PROMPT_DISMISSED_KEY = 'myroomie.remindersPromptDismissed';

// Reminders that arrive while the app is open still show as a banner.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** Android 13+ needs a channel before the permission prompt and the token. */
async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
    name: 'Payment reminders',
    importance: AndroidImportance.HIGH,
  });
}

function toPermission(p: Notifications.NotificationPermissionsStatus): PushPermission {
  if (p.granted) return 'granted';
  // iOS counts "provisional" as allowed (quiet delivery).
  if (p.ios?.status === IosAuthorizationStatus.PROVISIONAL) return 'granted';
  return p.canAskAgain ? 'undetermined' : 'denied';
}

export async function getPushPermission(): Promise<PushPermission> {
  if (!Device.isDevice) return 'unsupported';
  try {
    return toPermission(await Notifications.getPermissionsAsync());
  } catch {
    return 'unsupported';
  }
}

/** Shows the system prompt (only if it can still be shown). */
export async function requestPushPermission(): Promise<PushPermission> {
  if (!Device.isDevice) return 'unsupported';
  try {
    await ensureChannel();
    return toPermission(await Notifications.requestPermissionsAsync());
  } catch {
    return 'unsupported';
  }
}

/**
 * This phone's Expo push token, or null when push is not available (no permission, a
 * simulator, Expo Go on Android, or no EAS project ID yet).
 */
export async function getPushToken(): Promise<{
  token: string;
  platform: 'ios' | 'android';
} | null> {
  if ((await getPushPermission()) !== 'granted') return null;
  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId ?? undefined;
  if (!projectId) return null;
  try {
    await ensureChannel();
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    return { token: data, platform: Platform.OS === 'ios' ? 'ios' : 'android' };
  } catch {
    return null;
  }
}

export function openNotificationSettings(): void {
  void Linking.openSettings();
}

function readTap(response: Notifications.NotificationResponse | null): ReminderTap | null {
  if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) {
    return null;
  }
  const data = response.notification.request.content.data as Record<string, unknown> | undefined;
  if (data?.type !== 'payment_reminder') return null;
  return { roomId: typeof data.roomId === 'string' ? data.roomId : null };
}

/** Calls `listener` when the person taps a reminder, including the one that opened the app. */
export function addReminderTapListener(listener: (tap: ReminderTap) => void): () => void {
  let active = true;
  void Notifications.getLastNotificationResponseAsync().then((response) => {
    const tap = readTap(response);
    if (active && tap) {
      listener(tap);
      void Notifications.clearLastNotificationResponseAsync();
    }
  });
  const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
    const tap = readTap(response);
    if (tap) listener(tap);
  });
  return () => {
    active = false;
    subscription.remove();
  };
}

/** Calls `listener` when a reminder arrives while the app is open. */
export function addReminderReceivedListener(listener: () => void): () => void {
  const subscription = Notifications.addNotificationReceivedListener((notification) => {
    const data = notification.request.content.data as Record<string, unknown> | undefined;
    if (data?.type === 'payment_reminder') listener();
  });
  return () => subscription.remove();
}

function storage(): Pick<Storage, 'getItem' | 'setItem'> | null {
  try {
    // The same on-device store the Supabase session uses.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('expo-sqlite/localStorage/install');
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function wasPromptDismissed(): boolean {
  return storage()?.getItem(PROMPT_DISMISSED_KEY) === '1';
}

export function dismissPrompt(): void {
  storage()?.setItem(PROMPT_DISMISSED_KEY, '1');
}
