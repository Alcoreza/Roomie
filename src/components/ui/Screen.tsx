import { useState, type ReactNode } from 'react';
import {
  Platform,
  RefreshControl,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { KeyboardAwareScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { maxContentWidth, screenPadding, spacing, useColors } from '@/theme';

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
  testID?: string;
}

/** Space kept between a focused field and the top of the keyboard (or the footer above it). */
const keyboardGap = spacing.lg;

/**
 * Standard screen container: background, safe areas, keyboard avoidance, max content width and
 * consistent edge padding. Screens with a native header rely on automatic content insets.
 *
 * Keyboard handling uses react-native-keyboard-controller rather than React Native's
 * KeyboardAvoidingView. Android builds draw edge-to-edge, so the window no longer shrinks for the
 * keyboard (adjustResize has no effect) and fields ended up hidden behind it in release APKs.
 * The library reads the keyboard frame directly on both platforms, scrolls the focused field into
 * view, adds room to scroll past the last field, and moves the footer with the keyboard frame by
 * frame.
 */
export function Screen({
  children,
  scroll = true,
  footer,
  refreshing,
  onRefresh,
  edgeTop = false,
  contentStyle,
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

  // The footer rides on top of the keyboard. Its safe-area padding is hidden behind the keyboard
  // then, so only the rest of it covers content.
  const [footerHeight, setFooterHeight] = useState(0);
  const footerBottomPadding = insets.bottom + spacing.sm;
  const footerOverKeyboard = footer ? Math.max(footerHeight - insets.bottom, 0) : 0;

  return (
    <View testID={testID} style={[styles.root, { backgroundColor: colors.background }]}>
      {scroll ? (
        <KeyboardAwareScrollView
          style={styles.root}
          contentContainerStyle={styles.scrollContainer}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          bottomOffset={footerOverKeyboard + keyboardGap}
          extraKeyboardSpace={footerOverKeyboard}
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
          <View style={inner}>{children}</View>
        </KeyboardAwareScrollView>
      ) : (
        <View style={[styles.root, styles.scrollContainer]}>
          <View style={[inner, styles.root]}>{children}</View>
        </View>
      )}
      {footer ? (
        <KeyboardStickyView
          offset={{ opened: insets.bottom }}
          onLayout={(e) => setFooterHeight(e.nativeEvent.layout.height)}
          style={[
            styles.footer,
            {
              backgroundColor: colors.background,
              borderTopColor: colors.separator,
              paddingBottom: footerBottomPadding,
            },
          ]}>
          <View style={styles.footerInner}>{footer}</View>
        </KeyboardStickyView>
      ) : null}
    </View>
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
