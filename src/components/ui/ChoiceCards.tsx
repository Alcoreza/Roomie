import { Pressable, StyleSheet, View } from 'react-native';

import { radius, spacing, touchTarget, useColors } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

export interface Choice<T extends string> {
  value: T;
  title: string;
  description: string;
  icon: IconName;
}

export interface ChoiceCardsProps<T extends string> {
  label: string;
  value: T | undefined;
  options: Choice<T>[];
  onChange: (value: T) => void;
  error?: string;
  testID?: string;
}

/**
 * Large radio cards for decisions that need a sentence of explanation (e.g. prepaid vs
 * postpaid). Selection is shown by border, check mark and text weight, not colour alone.
 */
export function ChoiceCards<T extends string>({
  label,
  value,
  options,
  onChange,
  error,
  testID,
}: ChoiceCardsProps<T>) {
  const colors = useColors();
  return (
    <View style={styles.group} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <AppText variant="subhead" tone="secondary">
        {label}
      </AppText>
      <View style={styles.row}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              android_ripple={{ color: 'rgba(35,39,47,0.08)', foreground: true }}
              key={option.value}
              testID={testID ? `${testID}-${option.value}` : undefined}
              accessibilityRole="radio"
              accessibilityLabel={`${option.title}. ${option.description}`}
              accessibilityState={{ checked: selected }}
              onPress={() => onChange(option.value)}
              style={({ pressed }) => [
                styles.card,
                {
                  backgroundColor: selected ? colors.primarySoft : colors.surface,
                  borderColor: selected ? colors.primary : colors.border,
                  borderWidth: selected ? 2 : 1,
                },
                pressed ? styles.pressed : null,
              ]}>
              <View style={styles.head}>
                <Icon
                  name={option.icon}
                  size={22}
                  color={selected ? colors.onPrimarySoft : colors.textSecondary}
                />
                {selected ? <Icon name="checkCircle" size={20} color={colors.primary} /> : null}
              </View>
              <AppText
                variant="bodyStrong"
                style={{ color: selected ? colors.onPrimarySoft : colors.text }}>
                {option.title}
              </AppText>
              <AppText variant="footnote" tone="secondary">
                {option.description}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      {error ? (
        <AppText variant="footnote" tone="danger" accessibilityLiveRegion="polite">
          {`⚠︎ ${error}`}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.xs },
  row: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  card: {
    flex: 1,
    minWidth: 140,
    minHeight: touchTarget * 2,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    padding: spacing.sm + 2,
    overflow: 'hidden',
    gap: spacing.xxs,
  },
  head: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.xxs },
  pressed: { opacity: 0.88 },
});
