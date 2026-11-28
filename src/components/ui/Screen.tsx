import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { maxContentWidth, screenPadding, spacing, useColors } from '@/theme';

import { AmbientBackdrop } from './AmbientBackdrop';

/** On web, native tabs render as a top bar; keep content clear of it. Phones are unaffected. */
export const webTabBarOffset = Platform.OS === 'web' ? 56 : 0;

export interface ScreenProps {
  children: ReactNode;
  /** Scrolls by default. Use false for screens that host their own list. */
  scroll?: boolean;
  /** Content pinned to the bottom (e.g. a primary submit button), kept above the keyboard. */
  footer?: ReactNode;
  /** Pull to refresh. */
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Adds top safe-area padding for screens without a navigation header. */
  edgeTop?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  /** Soft drifting pastel shapes behind the top of the screen. */
  backdrop?: boolean;
  testID?: string;
}

/**
 * Standard screen container: background, safe areas, keyboard avoidance, max content width and
 * consistent edge padding. Screens with a native header rely on automatic content insets.
 */
export function Screen({
  children,
  scroll = true,
  footer,
  refreshing,
  onRefresh,
  edgeTop = false,
  contentStyle,
  backdrop = false,
  testID,
}: ScreenProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const inner = [
    styles.content,
    edgeTop ? { paddingTop: insets.top + spacing.md + webTabBarOffset } : null,
    !footer ? { paddingBottom: insets.bottom + spacing.xl } : null,
    contentStyle,
  ];

  return (
    <KeyboardAvoidingView
      testID={testID}
      style={[styles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
      {scroll ? (
        <ScrollView
          style={styles.root}
          contentContainerStyle={styles.scrollContainer}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={!!refreshing}
                onRefresh={onRefresh}
                tintColor={colors.primary}
                colors={[colors.primary]}
              />
            ) : undefined
          }>
          {backdrop ? <AmbientBackdrop /> : null}
          <View style={inner}>{children}</View>
        </ScrollView>
      ) : (
        <View style={[styles.root, styles.scrollContainer]}>
          <View style={[inner, styles.root]}>{children}</View>
        </View>
      )}
      {footer ? (
        <View
          style={[
            styles.footer,
            {
              backgroundColor: colors.background,
              borderTopColor: colors.separator,
              paddingBottom: insets.bottom + spacing.sm,
            },
          ]}>
          <View style={styles.footerInner}>{footer}</View>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContainer: { alignItems: 'center' },
  content: {
    width: '100%',
    maxWidth: maxContentWidth,
    paddingHorizontal: screenPadding,
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.sm,
    paddingHorizontal: screenPadding,
    alignItems: 'center',
  },
  footerInner: { width: '100%', maxWidth: maxContentWidth, gap: spacing.xs },
});
