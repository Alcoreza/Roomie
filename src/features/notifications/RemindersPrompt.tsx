import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { describeError } from '@/components/feedback';
import { AppText, Button, Card, Icon, IconButton, motion } from '@/components/ui';
import { useToast } from '@/providers/ToastProvider';
import { spacing, useColors } from '@/theme';

import { useEnableReminders, useNotificationSettings, usePushPermission } from './hooks';
import { dismissPrompt, wasPromptDismissed } from './push';

/**
 * A soft ask before the system prompt, shown once on Balances while notifications have never
 * been asked for. The system dialog only appears after "Turn on".
 */
export function RemindersPrompt() {
  const colors = useColors();
  const toast = useToast();
  const { permission, setPermission } = usePushPermission();
  const settings = useNotificationSettings();
  const enable = useEnableReminders();
  const [dismissed, setDismissed] = useState(wasPromptDismissed);

  if (dismissed || permission !== 'undetermined' || settings.data?.remindersMuted !== false) {
    return null;
  }

  const close = () => {
    dismissPrompt();
    setDismissed(true);
  };

  return (
    <Animated.View entering={motion.fadeIn} exiting={motion.fadeOut} layout={motion.reflow}>
      <Card testID="reminders-prompt">
        <View style={styles.row}>
          <Icon name="bell" size={22} color={colors.primary} />
          <AppText variant="bodyStrong" style={styles.flex}>
            Get reminders from roommates
          </AppText>
          <IconButton icon="close" accessibilityLabel="Not now" onPress={close} />
        </View>
        <Button
          title="Turn on"
          variant="secondary"
          loading={enable.isPending}
          onPress={() =>
            enable.mutate(undefined, {
              onSuccess: (next) => {
                setPermission(next);
                close();
                if (next === 'granted') toast.show('Reminders are on');
              },
              onError: (error) => toast.show(describeError(error).message, 'error'),
            })
          }
          testID="reminders-prompt-enable"
        />
      </Card>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  flex: { flex: 1 },
});
