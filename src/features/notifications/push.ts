import type { PushPermission, ReminderTap } from './push.types';

/**
 * Web (and any platform without push): reminders can't reach this device. The native
 * version is push.native.ts. Settings (mute) still work, they live on the server.
 */

export const REMINDER_CHANNEL_ID = 'reminders';

export async function getPushPermission(): Promise<PushPermission> {
  return 'unsupported';
}

export async function requestPushPermission(): Promise<PushPermission> {
  return 'unsupported';
}

export async function getPushToken(): Promise<{
  token: string;
  platform: 'ios' | 'android';
} | null> {
  return null;
}

export function openNotificationSettings(): void {}

export function addReminderTapListener(_listener: (tap: ReminderTap) => void): () => void {
  return () => {};
}

export function addReminderReceivedListener(_listener: () => void): () => void {
  return () => {};
}

export function wasPromptDismissed(): boolean {
  return true;
}

export function dismissPrompt(): void {}
