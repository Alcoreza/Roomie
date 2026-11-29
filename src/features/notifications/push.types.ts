/** Whether this phone can show reminders. `unsupported`: web, simulators, Expo Go. */
export type PushPermission = 'granted' | 'undetermined' | 'denied' | 'unsupported';

export interface ReminderTap {
  roomId: string | null;
}
