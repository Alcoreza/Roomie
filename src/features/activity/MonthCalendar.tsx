import * as Haptics from 'expo-haptics';
import { memo, useCallback, useMemo } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { AppText, Card, CSS_EASE_OUT, motion } from '@/components/ui';
import { dayKey, monthGrid, type DaySummary } from '@/domain/calendar';
import { fonts, radius, spacing, touchTarget, useColors } from '@/theme';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

/** Tint step for a day: thirds of the busiest day's total, so the month reads at a glance. */
function heatLevel(total: number, max: number): number {
  if (total <= 0 || max <= 0) return 0;
  return Math.min(3, Math.ceil((total / max) * 3));
}

/**
 * The month grid. Days are tinted by how much money was recorded, marked with a dot for
 * expenses and a ring for payments, and slide in from the side the person navigated towards.
 */
export function MonthCalendar({
  year,
  month,
  direction,
  byDay,
  selectedDay,
  todayKey,
  onSelectDay,
}: {
  year: number;
  month: number;
  direction: 1 | -1;
  byDay: Map<string, DaySummary>;
  selectedDay: string | null;
  todayKey: string;
  onSelectDay: (key: string) => void;
}) {
  const colors = useColors();
  const weeks = useMemo(() => monthGrid(year, month), [year, month]);
  const maxDay = useMemo(
    () => Math.max(0, ...[...byDay.values()].map((d) => d.totalCentavos)),
    [byDay],
  );
  const select = useCallback(
    (key: string) => {
      if (Platform.OS === 'ios') void Haptics.selectionAsync();
      onSelectDay(key);
    },
    [onSelectDay],
  );

  return (
    <Card padded={false} testID="activity-calendar">
      <View
        style={[styles.weekRow, styles.weekHeader]}
        importantForAccessibility="no-hide-descendants">
        {WEEKDAYS.map((d, i) => (
          <AppText key={i} variant="caption" tone="muted" style={styles.weekday}>
            {d}
          </AppText>
        ))}
      </View>

      <Animated.View
        key={`${year}-${month}`}
        entering={direction === 1 ? motion.fromRight : motion.fromLeft}>
        {weeks.map((week, w) => (
          <View key={w} style={styles.weekRow}>
            {week.map((date, i) => {
              if (!date) return <View key={i} style={styles.cell} />;
              const key = dayKey(date);
              const day = byDay.get(key);
              return (
                <DayCell
                  key={i}
                  date={date}
                  dayKeyValue={key}
                  expenseCount={day?.expenseCount ?? 0}
                  paymentCount={day?.paymentCount ?? 0}
                  heat={heatLevel(day?.totalCentavos ?? 0, maxDay)}
                  selected={selectedDay === key}
                  isToday={todayKey === key}
                  onSelect={select}
                />
              );
            })}
          </View>
        ))}
      </Animated.View>

      <View style={[styles.legend, { borderTopColor: colors.separator }]}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: colors.primary }]} />
          <AppText variant="caption" tone="secondary">
            Expense
          </AppText>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.ring, { borderColor: colors.accent }]} />
          <AppText variant="caption" tone="secondary">
            Payment
          </AppText>
        </View>
        <View style={styles.spacer} />
        <View
          style={styles.legendItem}
          accessible
          accessibilityLabel="Darker days had more money recorded">
          <AppText variant="caption" tone="secondary">
            Less
          </AppText>
          {colors.heat.map((tint) => (
            <View key={tint} style={[styles.swatch, { backgroundColor: tint }]} />
          ))}
          <AppText variant="caption" tone="secondary">
            More
          </AppText>
        </View>
      </View>
    </Card>
  );
}

const DayCell = memo(function DayCell({
  date,
  dayKeyValue,
  expenseCount,
  paymentCount,
  heat,
  selected,
  isToday,
  onSelect,
}: {
  date: Date;
  dayKeyValue: string;
  expenseCount: number;
  paymentCount: number;
  heat: number;
  selected: boolean;
  isToday: boolean;
  onSelect: (key: string) => void;
}) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const parts: string[] = [];
  if (expenseCount) parts.push(`${expenseCount} ${expenseCount === 1 ? 'expense' : 'expenses'}`);
  if (paymentCount) parts.push(`${paymentCount} ${paymentCount === 1 ? 'payment' : 'payments'}`);
  return (
    <Pressable
      style={styles.cell}
      onPress={() => onSelect(dayKeyValue)}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${WEEKDAY_NAMES[date.getDay()]} ${date.getDate()}${
        isToday ? ', today' : ''
      }${parts.length ? `, ${parts.join(', ')}` : ', nothing recorded'}`}
      testID={`activity-day-${dayKeyValue}`}>
      {({ pressed }) => (
        <>
          <Animated.View
            style={[
              styles.bubble,
              {
                backgroundColor: selected
                  ? colors.primary
                  : heat > 0
                    ? colors.heat[heat - 1]
                    : pressed
                      ? colors.surfaceMuted
                      : 'transparent',
                borderColor: isToday && !selected ? colors.primary : 'transparent',
                // Selection grows the day slightly; pressing dips it. Colour always eases.
                transform: [{ scale: reduced ? 1 : selected ? 1.06 : pressed ? 0.92 : 1 }],
                transitionProperty: ['backgroundColor', 'transform'],
                transitionDuration: 160,
                transitionTimingFunction: CSS_EASE_OUT,
              },
            ]}>
            <AppText
              variant="subhead"
              numeric
              style={{
                color: selected ? colors.onPrimary : isToday ? colors.primary : colors.text,
                fontFamily: selected || isToday ? fonts.bodyBold : fonts.body,
              }}>
              {date.getDate()}
            </AppText>
          </Animated.View>
          <View style={styles.markers}>
            {expenseCount ? (
              <View style={[styles.dot, { backgroundColor: colors.primary }]} />
            ) : null}
            {paymentCount ? <View style={[styles.ring, { borderColor: colors.accent }]} /> : null}
          </View>
        </>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  weekHeader: { paddingTop: spacing.sm },
  weekRow: { flexDirection: 'row', paddingHorizontal: spacing.xs },
  weekday: { flex: 1, textAlign: 'center', paddingVertical: spacing.xxs },
  cell: {
    flex: 1,
    minHeight: touchTarget + 4,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  bubble: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markers: { flexDirection: 'row', gap: 3, height: 6 },
  dot: { width: 6, height: 6, borderRadius: radius.full },
  // Payments use a ring, expenses a filled dot: shape tells them apart, not only colour.
  ring: { width: 6, height: 6, borderRadius: radius.full, borderWidth: 1.5 },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    marginTop: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  spacer: { flex: 1 },
  swatch: { width: 10, height: 10, borderRadius: 3 },
});
