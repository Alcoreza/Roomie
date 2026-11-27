import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { maxContentWidth, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';

export interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message?: string;
  /** Summary rows or other content shown before the actions. */
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  testID?: string;
}

/**
 * Bottom-sheet confirmation used before saving money records or voiding them.
 * Presented as a native modal and dismissible with the Android back button.
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  children,
  confirmLabel,
  cancelLabel = 'Go back',
  destructive,
  loading,
  onConfirm,
  onCancel,
  testID,
}: ConfirmDialogProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={loading ? () => {} : onCancel}>
      <View style={styles.root}>
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
          accessibilityRole="button"
          accessibilityLabel={cancelLabel}
          onPress={loading ? undefined : onCancel}
        />
        <View
          testID={testID}
          accessibilityViewIsModal
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, paddingBottom: insets.bottom + spacing.md },
          ]}>
          <View style={[styles.grabber, { backgroundColor: colors.border }]} />
          <ScrollView contentContainerStyle={styles.content} bounces={false}>
            <AppText variant="title2" accessibilityRole="header">
              {title}
            </AppText>
            {message ? (
              <AppText variant="body" tone="secondary">
                {message}
              </AppText>
            ) : null}
            {children}
          </ScrollView>
          <View style={styles.actions}>
            <Button
              title={confirmLabel}
              variant={destructive ? 'destructive' : 'primary'}
              size="lg"
              loading={loading}
              onPress={onConfirm}
              fullWidth
              testID={testID ? `${testID}-confirm` : undefined}
            />
            <Button
              title={cancelLabel}
              variant="ghost"
              disabled={loading}
              onPress={onCancel}
              fullWidth
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: {
    width: '100%',
    maxWidth: maxContentWidth,
    maxHeight: '85%',
    borderTopLeftRadius: radius.lg + 8,
    borderTopRightRadius: radius.lg + 8,
    paddingTop: spacing.xs,
  },
  grabber: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, marginBottom: spacing.xs },
  content: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, gap: spacing.sm },
  actions: { paddingHorizontal: spacing.lg, gap: spacing.xxs, paddingTop: spacing.xs },
});

/** Label/value row used inside confirmation summaries and detail screens. */
export function SummaryRow({
  label,
  value,
  strong,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <View style={summaryStyles.row} accessible accessibilityLabel={`${label}: ${value}`}>
      <AppText variant="subhead" tone="secondary" style={summaryStyles.label}>
        {label}
      </AppText>
      <AppText
        variant={strong ? 'headline' : 'body'}
        numeric
        align="right"
        style={summaryStyles.value}>
        {value}
      </AppText>
    </View>
  );
}

const summaryStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: 2,
  },
  label: { flexShrink: 1 },
  value: { flexShrink: 1 },
});
