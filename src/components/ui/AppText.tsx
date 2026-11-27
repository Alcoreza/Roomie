import { Text, type TextProps } from 'react-native';

import { tabularNumbers, typography, useColors, type TypographyVariant } from '@/theme';

export type TextTone =
  'default' | 'secondary' | 'muted' | 'primary' | 'positive' | 'negative' | 'danger' | 'onPrimary';

export interface AppTextProps extends TextProps {
  variant?: TypographyVariant;
  tone?: TextTone;
  /** Use tabular digits so amounts line up. */
  numeric?: boolean;
  align?: 'left' | 'center' | 'right';
}

/** The only text component screens use. Sizes come from the type ramp; text scales with OS settings. */
export function AppText({
  variant = 'body',
  tone = 'default',
  numeric,
  align,
  style,
  ...props
}: AppTextProps) {
  const colors = useColors();
  const color = {
    default: colors.text,
    secondary: colors.textSecondary,
    muted: colors.textMuted,
    primary: colors.primary,
    positive: colors.positive,
    negative: colors.negative,
    danger: colors.danger,
    onPrimary: colors.onPrimary,
  }[tone];

  return (
    <Text
      style={[
        typography[variant],
        { color },
        numeric ? tabularNumbers : null,
        align ? { textAlign: align } : null,
        style,
      ]}
      {...props}
    />
  );
}
