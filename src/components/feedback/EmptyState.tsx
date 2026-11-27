import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Mascot, type MascotMood } from '@/components/brand/Mascot';
import { AppText } from '@/components/ui/AppText';
import { Icon, type IconName } from '@/components/ui/Icon';
import { spacing, useColors } from '@/theme';

export interface EmptyStateProps {
  icon: IconName;
  /** Show Roomie the mascot in this mood instead of the icon. */
  mascot?: MascotMood;
  title: string;
  message?: string;
  action?: ReactNode;
  testID?: string;
  compact?: boolean;
}

export function EmptyState({
  icon,
  mascot,
  title,
  message,
  action,
  testID,
  compact,
}: EmptyStateProps) {
  const colors = useColors();
  return (
    <View testID={testID} style={[styles.container, compact ? styles.compact : null]}>
      {mascot ? (
        <Mascot mood={mascot} size={compact ? 84 : 110} style={styles.icon} />
      ) : (
        <Icon name={icon} size={36} color={colors.primary} weight="light" style={styles.icon} />
      )}
      <AppText variant="headline" align="center" accessibilityRole="header">
        {title}
      </AppText>
      {message ? (
        <AppText variant="subhead" tone="secondary" align="center">
          {message}
        </AppText>
      ) : null}
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    gap: spacing.xs,
  },
  compact: { paddingVertical: spacing.md },
  icon: { marginBottom: spacing.xs },
  action: { marginTop: spacing.sm, alignSelf: 'stretch' },
});
