import { BottomSheet, Host, RNHostView } from '@expo/ui';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { fonts, radius, spacing, touchTarget, useColors } from '@/theme';

import Animated from 'react-native-reanimated';

import { AppText } from './AppText';
import { Icon } from './Icon';
import { CSS_EASE_OUT, motion } from './motion';
import { PressableScale } from './PressableScale';

export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

export interface SelectFieldProps<T extends string> {
  /** Names the choice; shown as the sheet title and read by screen readers. */
  label: string;
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
  testID?: string;
}

/**
 * A compact dropdown: a flat filled button showing the current choice on one line, which opens
 * a native bottom sheet (@expo/ui) listing the options. No outlines, so a row of them stays calm.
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
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value)?.label ?? '';
  const active = options[0]?.value !== value;

  const choose = (next: T) => {
    if (Platform.OS === 'ios') void Haptics.selectionAsync();
    setOpen(false);
    if (next !== value) onChange(next);
  };

  return (
    <View style={styles.field}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current}`}
        accessibilityHint="Opens the list of choices"
        accessibilityState={{ disabled: !!disabled, expanded: open }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        testID={testID}
        style={[
          styles.trigger,
          {
            backgroundColor: active ? colors.primarySoft : colors.fill,
            opacity: disabled ? 0.45 : 1,
            // The fill eases between neutral and "filter on" instead of flipping.
            transitionProperty: 'backgroundColor',
            transitionDuration: 200,
          },
        ]}>
        <View style={styles.text}>
          <AppText variant="caption" tone="muted" numberOfLines={1}>
            {label}
          </AppText>
          {/* A new choice fades in rather than snapping. */}
          <Animated.View key={current} entering={motion.fadeIn}>
            <AppText
              variant="subhead"
              numberOfLines={1}
              style={{
                color: active ? colors.onPrimarySoft : colors.text,
                fontFamily: fonts.bodyBold,
              }}>
              {current}
            </AppText>
          </Animated.View>
        </View>
        {/* The chevron turns while the sheet is open, tying the button to the sheet. */}
        <Animated.View
          style={{
            transform: [{ rotate: open ? '180deg' : '0deg' }],
            transitionProperty: 'transform',
            transitionDuration: 200,
            transitionTimingFunction: CSS_EASE_OUT,
          }}>
          <Icon
            name="chevronDown"
            size={14}
            color={active ? colors.onPrimarySoft : colors.textSecondary}
          />
        </Animated.View>
      </PressableScale>

      <Host style={styles.sheetHost}>
        <BottomSheet
          isPresented={open}
          onDismiss={() => setOpen(false)}
          containerColor={colors.surface}
          testID={testID ? `${testID}-sheet` : undefined}>
          <RNHostView matchContents={{ vertical: true }}>
            <View style={styles.sheet}>
              <AppText variant="headline" accessibilityRole="header" style={styles.sheetTitle}>
                {label}
              </AppText>
              {options.map((option) => {
                const selected = option.value === value;
                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="radio"
                    accessibilityLabel={option.label}
                    accessibilityState={{ checked: selected }}
                    onPress={() => choose(option.value)}
                    testID={testID ? `${testID}-option-${option.value}` : undefined}
                    style={({ pressed }) => [
                      styles.option,
                      {
                        backgroundColor: selected
                          ? colors.primarySoft
                          : pressed
                            ? colors.surfaceMuted
                            : 'transparent',
                      },
                    ]}>
                    <AppText
                      variant="body"
                      style={{
                        flex: 1,
                        color: selected ? colors.onPrimarySoft : colors.text,
                        fontFamily: selected ? fonts.bodyBold : fonts.body,
                      }}>
                      {option.label}
                    </AppText>
                    {selected ? (
                      <Animated.View entering={motion.fadeIn}>
                        <Icon name="check" size={18} color={colors.onPrimarySoft} />
                      </Animated.View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </RNHostView>
        </BottomSheet>
      </Host>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { flex: 1, minWidth: 0 },
  trigger: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    paddingLeft: spacing.sm,
    paddingRight: spacing.xs + 2,
    paddingVertical: spacing.xxs + 2,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  text: { flex: 1, minWidth: 0 },
  // The sheet presents itself; its host takes no space in the row.
  sheetHost: { position: 'absolute', width: 0, height: 0 },
  sheet: { width: '100%', paddingHorizontal: spacing.md, paddingBottom: spacing.lg, gap: 2 },
  sheetTitle: { paddingVertical: spacing.sm, paddingHorizontal: spacing.xs },
  option: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
  },
});
