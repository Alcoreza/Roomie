import { Platform, StyleSheet, Switch, View } from 'react-native';

import { describeError } from '@/components/feedback';
import { AppText, Card, Icon } from '@/components/ui';
import { useToast } from '@/providers/ToastProvider';
import { spacing, touchTarget, useColors } from '@/theme';

import {
  useEnableReminders,
  useNotificationSettings,
  usePushPermission,
  useSetRemindersMuted,
} from './hooks';
import { openNotificationSettings } from './push';

/**
 * "Payment reminders" on/off. Off mutes reminders on the server, so they stop on every phone.
 * On also asks for the phone's permission the first time.
 */
export function RemindersSetting() {
  const colors = useColors();
  const toast = useToast();
  const settings = useNotificationSettings();
  const { permission, setPermission } = usePushPermission();
  const setMuted = useSetRemindersMuted();
  const enable = useEnableReminders();

  const on = settings.data ? !settings.data.remindersMuted : false;
  const busy = settings.isPending || setMuted.isPending || enable.isPending;
  const blocked = on && permission === 'denied';
  const note = blocked
    ? 'Allow notifications for MyRoomie in your phone settings'
    : on && permission === 'unsupported'
      ? 'This device can’t show notifications'
      : null;

  const onChange = (next: boolean) => {
    if (!next) {
      setMuted.mutate(true, {
        onError: (error) => toast.show(describeError(error).message, 'error'),
      });
      return;
    }
    enable.mutate(undefined, {
      onSuccess: setPermission,
      onError: (error) => toast.show(describeError(error).message, 'error'),
    });
  };

  return (
    <Card padded={false}>
      <View style={styles.row}>
        <Icon name="bell" size={22} color={colors.textSecondary} />
        <View style={styles.text}>
          <AppText variant="body">Payment reminders</AppText>
          {note ? (
            <AppText
              variant="footnote"
              tone="primary"
              onPress={blocked ? openNotificationSettings : undefined}
              accessibilityRole={blocked ? 'link' : undefined}>
              {note}
            </AppText>
          ) : null}
        </View>
        <Switch
          value={on}
          onValueChange={onChange}
          disabled={busy && !settings.data}
          trackColor={{ false: colors.border, true: colors.primary }}
          thumbColor={Platform.OS === 'android' ? colors.surface : undefined}
          ios_backgroundColor={colors.border}
          accessibilityLabel="Payment reminders"
          testID="settings-reminders-switch"
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: touchTarget + 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  text: { flex: 1, gap: 2 },
});
