import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { radius, touchTarget, useColors } from '@/theme';

import { Icon, type IconName } from './Icon';

export interface IconButtonProps {
  icon: IconName;
  /** Required: icon-only controls must be labelled for screen readers. */
  accessibilityLabel: string;
  onPress: () => void;
  tone?: 'default' | 'primary' | 'danger';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  tone = 'default',
  disabled,
  style,
  testID,
}: IconButtonProps) {
  const colors = useColors();
  const color = { default: colors.text, primary: colors.primary, danger: colors.danger }[tone];
  return (
    <Pressable
      android_ripple={{ color: 'rgba(35,39,47,0.12)', borderless: true }}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.base,
        pressed ? { backgroundColor: colors.surfaceMuted } : null,
        disabled ? styles.disabled : null,
        style,
      ]}>
      <Icon name={icon} size={22} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.4 },
});
