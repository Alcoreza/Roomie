import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { AppText, HeroCard, Icon, motion, PressableScale } from '@/components/ui';
import type { CategoryTotal } from '@/domain/insights';
import { CATEGORY_SHORT_LABELS } from '@/domain/labels';
import { formatPHP } from '@/domain/money';
import { fonts, radius, spacing, useColors } from '@/theme';

export interface MonthStats {
  spent: number;
  myShare: number;
  paidBack: number;
  categories: CategoryTotal[];
}

/**
 * Activity's one accent panel: month navigation, what the room spent, your share, what was paid
 * back, and where the money went. Figures slide in from the side the person moved towards.
 */
export function MonthPanel({
  monthName,
  monthKey,
  direction,
  stats,
  onPrev,
  onNext,
  onToday,
}: {
  monthName: string;
  /** Changes with the month, so the figures re-enter. */
  monthKey: string;
  direction: 1 | -1;
  stats: MonthStats | null;
  onPrev: () => void;
  onNext: () => void;
  /** Shown when looking at another month. */
  onToday?: () => void;
}) {
  const colors = useColors();
  const onHero = { color: colors.onHero };
  const muted = { color: colors.onHeroMuted };
  const entering = direction === 1 ? motion.fromRight : motion.fromLeft;

  return (
    <HeroCard testID="activity-month-panel">
      <View style={styles.bar}>
        <HeroArrow
          icon="chevronLeft"
          label="Previous month"
          onPress={onPrev}
          testID="activity-prev"
        />
        <Animated.View key={monthKey} entering={entering} style={styles.titleWrap}>
          <AppText
            variant="title2"
            style={[styles.title, onHero]}
            accessibilityRole="header"
            accessibilityLiveRegion="polite"
            testID="activity-month-title">
            {monthName}
          </AppText>
        </Animated.View>
        <HeroArrow icon="chevronRight" label="Next month" onPress={onNext} testID="activity-next" />
      </View>

      <Animated.View key={`stats-${monthKey}`} entering={entering}>
        <View style={styles.stats}>
          {[
            { label: 'Room spent', value: stats?.spent },
            { label: 'Your share', value: stats?.myShare },
            { label: 'Paid back', value: stats?.paidBack },
          ].map((stat) => (
            <View
              key={stat.label}
              style={styles.stat}
              accessible
              accessibilityLabel={`${stat.label}: ${
                stat.value === undefined ? 'loading' : formatPHP(stat.value)
              }`}>
              <AppText variant="caption" style={muted} numberOfLines={1}>
                {stat.label}
              </AppText>
              <AppText
                variant="headline"
                numeric
                numberOfLines={1}
                adjustsFontSizeToFit
                style={onHero}>
                {stat.value === undefined ? '…' : formatPHP(stat.value)}
              </AppText>
            </View>
          ))}
        </View>

        {stats && stats.categories.length > 0 ? (
          <View
            accessible
            accessibilityLabel={`Spending by category: ${stats.categories
              .map((c) => `${CATEGORY_SHORT_LABELS[c.category]} ${formatPHP(c.totalCentavos)}`)
              .join(', ')}`}>
            <View style={[styles.track, { backgroundColor: colors.heroChip }]}>
              {stats.categories.map((c) => (
                <View
                  key={c.category}
                  style={[
                    styles.segment,
                    { flexGrow: c.totalCentavos, backgroundColor: colors.category[c.category].bg },
                  ]}
                />
              ))}
            </View>
            <View style={styles.legend}>
              {stats.categories.map((c) => (
                <View key={c.category} style={styles.legendItem}>
                  <View
                    style={[styles.swatch, { backgroundColor: colors.category[c.category].bg }]}
                  />
                  <AppText variant="footnote" style={muted} numberOfLines={1}>
                    {CATEGORY_SHORT_LABELS[c.category]}
                  </AppText>
                  <AppText variant="footnote" numeric style={[onHero, styles.medium]}>
                    {formatPHP(c.totalCentavos)}
                  </AppText>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </Animated.View>

      {onToday ? (
        <Animated.View entering={motion.fadeIn} exiting={motion.fadeOut}>
          <PressableScale
            accessibilityRole="button"
            onPress={onToday}
            containerStyle={styles.todayWrap}
            style={[styles.today, { backgroundColor: colors.heroChip }]}
            testID="activity-today">
            <AppText variant="subhead" style={[onHero, { fontFamily: fonts.bodyBold }]}>
              Back to this month
            </AppText>
          </PressableScale>
        </Animated.View>
      ) : null}
    </HeroCard>
  );
}

function HeroArrow({
  icon,
  label,
  onPress,
  testID,
}: {
  icon: 'chevronLeft' | 'chevronRight';
  label: string;
  onPress: () => void;
  testID?: string;
}) {
  const colors = useColors();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      testID={testID}
      style={[styles.arrow, { backgroundColor: colors.heroChip }]}>
      <Icon name={icon} size={18} color={colors.onHero} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  titleWrap: { flex: 1 },
  title: { textAlign: 'center' },
  arrow: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stats: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md },
  stat: { flex: 1, gap: 2 },
  medium: { fontFamily: fonts.bodyMedium },
  track: {
    flexDirection: 'row',
    height: 10,
    gap: 2,
    borderRadius: radius.full,
    overflow: 'hidden',
    marginTop: spacing.md,
  },
  segment: { flexBasis: 0, minWidth: 6 },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing.md,
    rowGap: spacing.xxs,
    marginTop: spacing.sm,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  swatch: { width: 8, height: 8, borderRadius: 2 },
  todayWrap: { alignSelf: 'flex-start', marginTop: spacing.md },
  today: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs + 2,
    borderRadius: radius.full,
  },
});
