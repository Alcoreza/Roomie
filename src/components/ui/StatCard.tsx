import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { SkeletonBlock } from '@/components/feedback/LoadingSkeleton';
import { radius, shadows, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

export interface StatCardProps {
  label: string;
  /** Pre-formatted value, e.g. "₱1,234.00". `undefined` shows a skeleton. */
  value: string | undefined;
  caption?: string;
  icon: IconName;
  /** Accent colour for the icon and the thin top bar. */
  accent: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Compact metric card: icon, label, big number and a short caption. */
export function StatCard({ label, value, caption, icon, accent, style, testID }: StatCardProps) {
  const colors = useColors();
  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={value === undefined ? `${label}: loading` : `${label}: ${value}`}
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.separator },
        style,
      ]}>
      <View style={[styles.bar, { backgroundColor: accent }]} />
      <View style={styles.head}>
        <Icon name={icon} size={18} color={accent} />
        <AppText variant="caption" tone="secondary" numberOfLines={2} style={styles.flex}>
          {label}
        </AppText>
      </View>
      {value === undefined ? (
        <SkeletonBlock width="70%" height={22} />
      ) : (
        <AppText variant="title2" numeric numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </AppText>
      )}
      {caption ? (
        <AppText variant="caption" tone="muted" numberOfLines={2}>
          {caption}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 140,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.sm,
    paddingTop: spacing.sm + 4,
    gap: 6,
    overflow: 'hidden',
    boxShadow: shadows.card,
  },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, height: 4 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  flex: { flex: 1 },
});
