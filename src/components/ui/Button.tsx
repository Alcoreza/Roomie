import * as Haptics from 'expo-haptics';
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { radius, spacing, touchTarget, useColors } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';

export type ButtonVariant = 'primary' | 'secondary' | 'tonal' | 'ghost' | 'destructive';

export interface ButtonProps {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  /** sm: a compact 36dp pill for secondary actions inside cards; its touch area stays 48dp. */
  size?: 'sm' | 'md' | 'lg';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  /** Short reason shown to screen readers when disabled. */
  accessibilityHint?: string;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  disabled = false,
  accessibilityHint,
  fullWidth = false,
  style,
  testID,
}: ButtonProps) {
  const colors = useColors();
  const isDisabled = disabled || loading;

  const palette = {
    primary: {
      bg: colors.primary,
      fg: colors.onPrimary,
      border: colors.primary,
      ripple: 'rgba(255,255,255,0.24)',
    },
    secondary: {
      bg: colors.fill,
      fg: colors.text,
      border: colors.fill,
      ripple: 'rgba(35,39,47,0.08)',
    },
    tonal: {
      bg: colors.primarySoft,
      fg: colors.onPrimarySoft,
      border: colors.primarySoft,
      ripple: 'rgba(76,110,168,0.16)',
    },
    ghost: {
      bg: 'transparent',
      fg: colors.primary,
      border: 'transparent',
      ripple: 'rgba(76,110,168,0.12)',
    },
    destructive: {
      bg: colors.dangerSoft,
      fg: colors.danger,
      border: colors.dangerSoft,
      ripple: 'rgba(179,58,58,0.12)',
    },
  }[variant];

  return (
    <PressableScale
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      hitSlop={size === 'sm' ? 6 : undefined}
      onPress={() => {
        // A light tick on iOS; Android shows the standard Material ripple instead.
        if (Platform.OS === 'ios') void Haptics.selectionAsync();
        onPress?.();
      }}
      android_ripple={{ color: palette.ripple, foreground: true }}
      // The ripple is clipped to the pill by the outer touch area; the scale runs inside it.
      containerStyle={[styles.touch, fullWidth ? styles.fullWidth : null, style]}
      style={[
        styles.base,
        size === 'lg' ? styles.lg : size === 'sm' ? styles.sm : styles.md,
        { backgroundColor: palette.bg, borderColor: palette.border },
        isDisabled ? styles.disabled : null,
      ]}>
      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator color={palette.fg} accessibilityElementsHidden />
        ) : icon ? (
          <Icon name={icon} size={size === 'sm' ? 16 : 18} color={palette.fg} />
        ) : null}
        <AppText
          variant={size === 'sm' ? 'caption' : 'bodyStrong'}
          style={{ color: palette.fg }}
          numberOfLines={2}
          align="center">
          {title}
        </AppText>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: touchTarget,
    borderRadius: radius.full,
    borderCurve: 'continuous',
    borderWidth: 1,
    overflow: 'hidden', // clips the Android ripple to the pill shape
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  sm: { minHeight: 36, paddingVertical: spacing.xxs, paddingHorizontal: spacing.sm },
  md: { paddingVertical: spacing.sm },
  lg: { minHeight: 56, paddingVertical: spacing.md },
  fullWidth: { alignSelf: 'stretch' },
  content: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  touch: { borderRadius: radius.full, overflow: 'hidden' },
  disabled: { opacity: 0.45 },
});
