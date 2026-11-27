import { useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { radius, spacing, touchTarget, typography, useColors } from '@/theme';

import { AppText } from './AppText';

export type TextInputHandle = ComponentRef<typeof TextInput>;

export interface TextFieldProps extends Omit<TextInputProps, 'style' | 'ref'> {
  ref?: Ref<TextInputHandle>;
  /** Always-visible label. Placeholders never replace labels. */
  label: string;
  error?: string;
  helper?: string;
  /** Content drawn before the input, e.g. a currency sign. */
  prefix?: ReactNode;
  optional?: boolean;
  testID?: string;
}

export function TextField({
  ref,
  label,
  error,
  helper,
  prefix,
  optional,
  testID,
  onFocus,
  onBlur,
  editable = true,
  ...props
}: TextFieldProps) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.danger : focused ? colors.primary : colors.border;
  const message = error ?? helper;

  return (
    <View style={styles.container}>
      <AppText variant="subhead" tone="secondary" nativeID={testID ? `${testID}-label` : undefined}>
        {label}
        {optional ? (
          <AppText variant="subhead" tone="muted">
            {'  (optional)'}
          </AppText>
        ) : null}
      </AppText>
      <View
        style={[
          styles.field,
          {
            borderColor,
            borderWidth: focused || error ? 2 : 1,
            backgroundColor: editable ? colors.surface : colors.surfaceMuted,
          },
        ]}>
        {prefix}
        <TextInput
          ref={ref}
          testID={testID}
          accessibilityLabel={label}
          accessibilityHint={message}
          aria-invalid={!!error}
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.primary}
          editable={editable}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, typography.body, { color: colors.text }]}
          {...props}
        />
      </View>
      {message ? (
        <AppText
          variant="footnote"
          tone={error ? 'danger' : 'muted'}
          accessibilityLiveRegion={error ? 'polite' : 'none'}
          testID={testID && error ? `${testID}-error` : undefined}>
          {error ? `⚠︎ ${error}` : message}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xxs + 2 },
  field: {
    minHeight: touchTarget + 4,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    paddingHorizontal: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  input: { flex: 1, paddingVertical: spacing.sm, minHeight: touchTarget },
});
