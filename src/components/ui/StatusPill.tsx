import { StyleSheet, View } from 'react-native';

import { radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

export type StatusTone = 'neutral' | 'positive' | 'negative' | 'danger' | 'primary';

/** Short status label. Always includes text (and an optional icon) so colour is never the only cue. */
export function StatusPill({
  label,
  tone = 'neutral',
  icon,
}: {
  label: string;
  tone?: StatusTone;
  icon?: IconName;
}) {
  const colors = useColors();
  const map = {
    neutral: { bg: colors.surfaceMuted, fg: colors.textSecondary },
    positive: { bg: colors.positiveSoft, fg: colors.positive },
    negative: { bg: colors.negativeSoft, fg: colors.negative },
    danger: { bg: colors.dangerSoft, fg: colors.danger },
    primary: { bg: colors.primarySoft, fg: colors.onPrimarySoft },
  }[tone];
  return (
    <View style={[styles.pill, { backgroundColor: map.bg }]}>
      {icon ? <Icon name={icon} size={12} color={map.fg} /> : null}
      <AppText variant="caption" style={{ color: map.fg }}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xxs,
    paddingHorizontal: spacing.xs,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
});
