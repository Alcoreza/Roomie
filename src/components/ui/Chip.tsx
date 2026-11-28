import { Pressable, StyleSheet } from 'react-native';

import { fonts, radius, spacing, touchTarget, useColors } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

export interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  icon?: IconName;
  /** "radio" for single choice groups, "checkbox" for multi-select. */
  role?: 'radio' | 'checkbox';
  disabled?: boolean;
  testID?: string;
}

/** Selection chip. Selected state is shown with a check mark and weight, not colour alone. */
export function Chip({
  label,
  selected,
  onPress,
  icon,
  role = 'radio',
  disabled,
  testID,
}: ChipProps) {
  const colors = useColors();
  return (
    <Pressable
      android_ripple={{ color: 'rgba(35,39,47,0.08)', foreground: true }}
      testID={testID}
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{ checked: selected, selected, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? colors.primarySoft : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
        },
        pressed ? styles.pressed : null,
        disabled ? styles.disabled : null,
      ]}>
      {selected ? (
        <Icon name="check" size={16} color={colors.onPrimarySoft} />
      ) : icon ? (
        <Icon name={icon} size={16} color={colors.textSecondary} />
      ) : null}
      <AppText
        variant="subhead"
        style={{
          color: selected ? colors.onPrimarySoft : colors.text,
          fontFamily: selected ? fonts.bodyBold : fonts.body,
        }}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: touchTarget - 8,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    borderWidth: 1,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
  },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.45 },
});
