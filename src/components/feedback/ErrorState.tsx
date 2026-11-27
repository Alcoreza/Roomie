import { StyleSheet, View } from 'react-native';

import { Mascot } from '@/components/brand/Mascot';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { isRepositoryError } from '@/data';
import { spacing } from '@/theme';

export function describeError(error: unknown): {
  title: string;
  message: string;
  offline: boolean;
} {
  if (isRepositoryError(error)) {
    switch (error.code) {
      case 'network':
        return {
          title: "You're offline or the server is busy",
          message: 'Your data is safe. Check your connection, then try again.',
          offline: true,
        };
      case 'not_found':
        return { title: "We couldn't find that", message: error.message, offline: false };
      case 'forbidden':
        return { title: "You can't open this", message: error.message, offline: false };
      default:
        return { title: 'Something went wrong', message: error.message, offline: false };
    }
  }
  return {
    title: 'Something went wrong',
    message: 'Please try again. If it keeps happening, restart the app.',
    offline: false,
  };
}

export interface ErrorStateProps {
  error: unknown;
  onRetry?: () => void;
  retrying?: boolean;
  compact?: boolean;
  testID?: string;
}

/** Retryable error. Never shows raw error stacks or internal details to the person. */
export function ErrorState({ error, onRetry, retrying, compact, testID }: ErrorStateProps) {
  const { title, message } = describeError(error);
  return (
    <View
      testID={testID}
      accessibilityRole="alert"
      style={[styles.container, compact ? styles.compact : null]}>
      <Mascot mood="worried" size={compact ? 76 : 100} style={styles.icon} />
      <AppText variant="headline" align="center">
        {title}
      </AppText>
      <AppText variant="subhead" tone="secondary" align="center">
        {message}
      </AppText>
      {onRetry ? (
        <Button
          title="Try again"
          icon="refresh"
          variant="secondary"
          onPress={onRetry}
          loading={retrying}
          style={styles.retry}
          testID={testID ? `${testID}-retry` : undefined}
        />
      ) : null}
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
  icon: { marginBottom: spacing.xxs },
  retry: { marginTop: spacing.sm, minWidth: 160 },
});
