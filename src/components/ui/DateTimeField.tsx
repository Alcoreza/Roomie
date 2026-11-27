import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { formatDateTime } from '@/utils/dates';
import { radius, spacing, touchTarget, useColors, useIsDark } from '@/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';

export interface DateTimeFieldProps {
  label: string;
  value: Date;
  onChange: (date: Date) => void;
  error?: string;
  testID?: string;
}

/** Date and time of a payment. Future times are not selectable. */
export function DateTimeField({ label, value, onChange, error, testID }: DateTimeFieldProps) {
  const colors = useColors();
  const isDark = useIsDark();
  const now = new Date();

  const openAndroid = () => {
    DateTimePickerAndroid.open({
      value,
      mode: 'date',
      maximumDate: now,
      onChange: (event, date) => {
        if (event.type !== 'set' || !date) return;
        DateTimePickerAndroid.open({
          value: date,
          mode: 'time',
          onChange: (timeEvent, time) => {
            if (timeEvent.type !== 'set' || !time) return;
            const next = new Date(date);
            next.setHours(time.getHours(), time.getMinutes(), 0, 0);
            onChange(next > new Date() ? new Date() : next);
          },
        });
      },
    });
  };

  return (
    <View style={styles.container}>
      <AppText variant="subhead" tone="secondary">
        {label}
      </AppText>
      {Platform.OS === 'ios' ? (
        <View
          style={[styles.field, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          <Icon name="calendar" size={18} color={colors.textSecondary} />
          <DateTimePicker
            testID={testID}
            value={value}
            mode="datetime"
            display="compact"
            maximumDate={now}
            themeVariant={isDark ? 'dark' : 'light'}
            accentColor={colors.primary}
            accessibilityLabel={label}
            onChange={(_, date) => {
              if (date) onChange(date);
            }}
          />
        </View>
      ) : (
        <Pressable
          testID={testID}
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${formatDateTime(value.toISOString())}`}
          accessibilityHint={
            Platform.OS === 'android' ? 'Opens the date and time picker' : undefined
          }
          onPress={Platform.OS === 'android' ? openAndroid : () => onChange(new Date())}
          style={({ pressed }) => [
            styles.field,
            { borderColor: error ? colors.danger : colors.border, backgroundColor: colors.surface },
            pressed ? { opacity: 0.8 } : null,
          ]}>
          <Icon name="calendar" size={18} color={colors.textSecondary} />
          <AppText variant="body" style={styles.value}>
            {formatDateTime(value.toISOString())}
          </AppText>
          <AppText variant="subhead" tone="primary">
            {Platform.OS === 'android' ? 'Change' : 'Set to now'}
          </AppText>
        </Pressable>
      )}
      {error ? (
        <AppText variant="footnote" tone="danger" accessibilityLiveRegion="polite">
          {`⚠︎ ${error}`}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xxs + 2 },
  field: {
    minHeight: touchTarget + 4,
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    paddingHorizontal: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  value: { flex: 1 },
});
