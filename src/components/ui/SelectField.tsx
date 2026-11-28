import { Host, Picker } from '@expo/ui';
import { StyleSheet, View } from 'react-native';

import { radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';

export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

export interface SelectFieldProps<T extends string> {
  label: string;
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
  testID?: string;
}

/**
 * A labelled dropdown. Uses the native menu picker from @expo/ui (SwiftUI on iOS, Compose on
 * Android, a <select> on web), so it behaves like every other dropdown on the device.
 */
export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
  testID,
}: SelectFieldProps<T>) {
  const colors = useColors();
  return (
    <View style={[styles.field, disabled ? styles.disabled : null]} testID={testID}>
      <AppText variant="caption" tone="secondary" numberOfLines={1}>
        {label}
      </AppText>
      <View
        style={[styles.control, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        {/* The app is light-only, so the native control is pinned to light too. */}
        <Host
          matchContents={{ vertical: true }}
          colorScheme="light"
          seedColor={colors.primary}
          style={styles.host}>
          <Picker
            selectedValue={value}
            onValueChange={(next) => onChange(next as T)}
            appearance="menu"
            enabled={!disabled}
            accessibilityLabel={label}
            testID={testID ? `${testID}-picker` : undefined}>
            {options.map((option) => (
              <Picker.Item key={option.value} label={option.label} value={option.value} />
            ))}
          </Picker>
        </Host>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { flex: 1, minWidth: 0, gap: spacing.xxs },
  control: {
    minHeight: 44,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  host: { width: '100%' },
  disabled: { opacity: 0.5 },
});
