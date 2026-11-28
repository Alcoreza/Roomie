import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { Fragment, memo, useCallback, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, ReduceMotion } from 'react-native-reanimated';

import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback';
import { AppText, Button, Card, Chip, Icon, IconButton, Screen, StatusPill } from '@/components/ui';
import {
  buildCalendarEntries,
  dayKey,
  DEFAULT_CALENDAR_FILTERS,
  entriesInMonth,
  monthGrid,
  summarizeByDay,
  type CalendarEntry,
  type CalendarFilters,
  type CalendarKindFilter,
} from '@/domain/calendar';
import { CATEGORY_LABELS, METHOD_LABELS } from '@/domain/labels';
import { EXPENSE_CATEGORIES, type ID, type Settlement } from '@/domain/models';
import { formatPHP } from '@/domain/money';
import { fonts, radius, screenPadding, spacing, touchTarget, useColors } from '@/theme';
import { formatTime } from '@/utils/dates';

import { ExpenseRow } from '../expenses/ExpenseRow';
import { useExpenses } from '../expenses/hooks';
import { useMemberDirectory, type MemberDirectory } from '../rooms/hooks';
import { useSettlements } from '../settlements/hooks';

const KIND_FILTERS: { value: CalendarKindFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'expenses', label: 'Expenses' },
  { value: 'payments', label: 'Payments' },
];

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

const monthTitle = new Intl.DateTimeFormat('en-PH', { month: 'long', year: 'numeric' });
const dayTitle = new Intl.DateTimeFormat('en-PH', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
});

// Strong ease-out (expo-animation skill): the new month settles in quickly.
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const monthEntering = FadeIn.duration(180).easing(EASE_OUT).reduceMotion(ReduceMotion.System);

/**
 * Room calendar: every expense and payment by the day it was paid, visible to every member.
 * Filters narrow it by record type, category and person; tapping a day lists that day only.
 */
export function CalendarScreen({ roomId }: { roomId: ID }) {
  const router = useRouter();
  const colors = useColors();
  const expenses = useExpenses(roomId);
  const settlements = useSettlements(roomId);
  const { directory } = useMemberDirectory(roomId);
  const [today] = useState(() => new Date());
  const [cursor, setCursor] = useState(() => ({
    year: today.getFullYear(),
    month: today.getMonth(),
  }));
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [filters, setFilters] = useState<CalendarFilters>(DEFAULT_CALENDAR_FILTERS);

  const entries = useMemo(
    () =>
      expenses.data && settlements.data
        ? buildCalendarEntries(expenses.data, settlements.data, filters)
        : [],
    [expenses.data, settlements.data, filters],
  );
  const monthEntries = useMemo(
    () => entriesInMonth(entries, cursor.year, cursor.month),
    [entries, cursor],
  );
  const byDay = useMemo(() => summarizeByDay(monthEntries), [monthEntries]);
  const weeks = useMemo(() => monthGrid(cursor.year, cursor.month), [cursor]);
  const visible = useMemo(
    () =>
      selectedDay
        ? monthEntries.filter((e) => dayKey(new Date(e.at)) === selectedDay)
        : monthEntries,
    [monthEntries, selectedDay],
  );
  const visibleTotal = visible.reduce((sum, entry) => {
    const status = entry.kind === 'expense' ? entry.expense.status : entry.settlement.status;
    return status === 'active' ? sum + entry.amountCentavos : sum;
  }, 0);

  const shiftMonth = (delta: number) => {
    setSelectedDay(null);
    setCursor(({ year, month }) => {
      const d = new Date(year, month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };
  const isCurrentMonth = cursor.year === today.getFullYear() && cursor.month === today.getMonth();
  const todayKey = dayKey(today);

  const selectDay = useCallback((key: string) => {
    if (Platform.OS === 'ios') void Haptics.selectionAsync();
    setSelectedDay((current) => (current === key ? null : key));
  }, []);

  const setFilter = <K extends keyof CalendarFilters>(key: K, value: CalendarFilters[K]) =>
    setFilters((current) => {
      const next = { ...current, [key]: value };
      // Categories belong to expenses: picking "Payments" clears the category.
      if (key === 'kind' && value === 'payments') next.category = 'all';
      return next;
    });
  const filtered =
    filters.kind !== 'all' || filters.category !== 'all' || filters.memberId !== 'all';

  const loading = expenses.isPending || settlements.isPending;
  const error = expenses.error ?? settlements.error;
  const monthName = monthTitle.format(new Date(cursor.year, cursor.month, 1));
  const listTitle = selectedDay
    ? dayTitle.format(new Date(`${selectedDay}T00:00:00`))
    : `All of ${monthName.split(' ')[0]}`;

  const openExpense = useCallback((id: string) => router.push(`/expenses/${id}`), [router]);

  return (
    <Screen
      edgeTop
      testID="calendar-screen"
      refreshing={expenses.isRefetching || settlements.isRefetching}
      onRefresh={() => {
        void expenses.refetch();
        void settlements.refetch();
      }}>
      <AppText variant="display" accessibilityRole="header">
        Calendar
      </AppText>

      <View style={styles.filters}>
        <View style={styles.chipRow} accessibilityRole="radiogroup" accessibilityLabel="Show">
          {KIND_FILTERS.map((f) => (
            <Chip
              key={f.value}
              label={f.label}
              selected={filters.kind === f.value}
              onPress={() => setFilter('kind', f.value)}
              testID={`calendar-kind-${f.value}`}
            />
          ))}
        </View>
        {filters.kind !== 'payments' ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.bleed}
            contentContainerStyle={[styles.chipRow, styles.bleedContent]}
            accessibilityRole="radiogroup"
            accessibilityLabel="Category">
            <Chip
              label="Any category"
              selected={filters.category === 'all'}
              onPress={() => setFilter('category', 'all')}
              testID="calendar-category-all"
            />
            {EXPENSE_CATEGORIES.map((c) => (
              <Chip
                key={c}
                label={CATEGORY_LABELS[c]}
                selected={filters.category === c}
                onPress={() => setFilter('category', c)}
                testID={`calendar-category-${c}`}
              />
            ))}
          </ScrollView>
        ) : null}
        {directory ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.bleed}
            contentContainerStyle={[styles.chipRow, styles.bleedContent]}
            accessibilityRole="radiogroup"
            accessibilityLabel="Person">
            <Chip
              label="Everyone"
              selected={filters.memberId === 'all'}
              onPress={() => setFilter('memberId', 'all')}
              testID="calendar-member-all"
            />
            {directory.active.map((m) => (
              <Chip
                key={m.id}
                label={m.id === directory.current?.id ? 'You' : m.displayName}
                selected={filters.memberId === m.id}
                onPress={() => setFilter('memberId', m.id)}
                testID={`calendar-member-${m.id}`}
              />
            ))}
          </ScrollView>
        ) : null}
      </View>

      <Card padded={false} testID="calendar-month">
        <View style={styles.monthBar}>
          <IconButton
            icon="chevronLeft"
            accessibilityLabel="Previous month"
            onPress={() => shiftMonth(-1)}
            testID="calendar-prev"
          />
          <AppText
            variant="headline"
            style={styles.monthTitle}
            accessibilityRole="header"
            accessibilityLiveRegion="polite"
            testID="calendar-month-title">
            {monthName}
          </AppText>
          <IconButton
            icon="chevronRight"
            accessibilityLabel="Next month"
            onPress={() => shiftMonth(1)}
            testID="calendar-next"
          />
        </View>

        <View style={styles.weekRow} importantForAccessibility="no-hide-descendants">
          {WEEKDAYS.map((d, i) => (
            <AppText key={i} variant="caption" tone="muted" style={styles.weekday}>
              {d}
            </AppText>
          ))}
        </View>

        <Animated.View key={`${cursor.year}-${cursor.month}`} entering={monthEntering}>
          {weeks.map((week, w) => (
            <View key={w} style={styles.weekRow}>
              {week.map((date, i) =>
                date ? (
                  <DayCell
                    key={i}
                    date={date}
                    dayKeyValue={dayKey(date)}
                    expenseCount={byDay.get(dayKey(date))?.expenseCount ?? 0}
                    paymentCount={byDay.get(dayKey(date))?.paymentCount ?? 0}
                    selected={selectedDay === dayKey(date)}
                    isToday={todayKey === dayKey(date)}
                    onSelect={selectDay}
                  />
                ) : (
                  <View key={i} style={styles.cell} />
                ),
              )}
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
          {!isCurrentMonth ? <View style={styles.legendSpacer} /> : null}
          {!isCurrentMonth ? (
            <Button
              title="Today"
              variant="ghost"
              onPress={() => {
                setSelectedDay(null);
                setCursor({ year: today.getFullYear(), month: today.getMonth() });
              }}
              testID="calendar-today"
            />
          ) : null}
        </View>
      </Card>

      <View style={styles.listHeader}>
        <AppText variant="headline" accessibilityRole="header" testID="calendar-list-title">
          {listTitle}
        </AppText>
        {visible.length > 0 ? (
          <AppText variant="subhead" tone="secondary" numeric>
            {formatPHP(visibleTotal)}
          </AppText>
        ) : null}
      </View>

      {loading ? (
        <LoadingSkeleton lines={3} label="Loading the calendar" />
      ) : error ? (
        <ErrorState
          error={error}
          onRetry={() => {
            void expenses.refetch();
            void settlements.refetch();
          }}
        />
      ) : visible.length === 0 ? (
        <EmptyState
          icon="calendar"
          title={selectedDay ? 'Nothing on this day' : 'Nothing this month'}
          message={
            filtered
              ? 'Nothing matches these filters. Try clearing them.'
              : 'Expenses and payments show up here on the day they were paid.'
          }
          action={
            filtered ? (
              <Button
                title="Clear filters"
                variant="secondary"
                onPress={() => setFilters(DEFAULT_CALENDAR_FILTERS)}
              />
            ) : undefined
          }
          compact
          testID="calendar-empty"
        />
      ) : (
        <Card padded={false} testID="calendar-list">
          {visible.map((entry, index) => (
            <Fragment key={`${entry.kind}-${entry.id}`}>
              {index > 0 ? (
                <View style={[styles.divider, { backgroundColor: colors.separator }]} />
              ) : null}
              <EntryRow entry={entry} directory={directory} onOpenExpense={openExpense} />
            </Fragment>
          ))}
        </Card>
      )}
    </Screen>
  );
}

const DayCell = memo(function DayCell({
  date,
  dayKeyValue,
  expenseCount,
  paymentCount,
  selected,
  isToday,
  onSelect,
}: {
  date: Date;
  dayKeyValue: string;
  expenseCount: number;
  paymentCount: number;
  selected: boolean;
  isToday: boolean;
  onSelect: (key: string) => void;
}) {
  const colors = useColors();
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
      testID={`calendar-day-${dayKeyValue}`}>
      {({ pressed }) => (
        <>
          <Animated.View
            style={[
              styles.dayBubble,
              {
                backgroundColor: selected
                  ? colors.primary
                  : pressed
                    ? colors.surfaceMuted
                    : 'transparent',
                borderColor: isToday && !selected ? colors.primary : 'transparent',
                transitionProperty: 'backgroundColor',
                transitionDuration: 150,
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

function EntryRow({
  entry,
  directory,
  onOpenExpense,
}: {
  entry: CalendarEntry;
  directory: MemberDirectory | null | undefined;
  onOpenExpense: (id: string) => void;
}) {
  if (entry.kind === 'expense') {
    const e = entry.expense;
    return (
      <ExpenseRow
        expense={e}
        payerName={
          directory?.current?.id === e.payerMemberId
            ? 'You'
            : (directory?.nameOf(e.payerMemberId) ?? '…')
        }
        onPress={onOpenExpense}
      />
    );
  }
  return <PaymentRow settlement={entry.settlement} directory={directory} />;
}

function PaymentRow({
  settlement,
  directory,
}: {
  settlement: Settlement;
  directory: MemberDirectory | null | undefined;
}) {
  const colors = useColors();
  const voided = settlement.status === 'voided';
  const name = (id: ID) => (directory?.current?.id === id ? 'You' : (directory?.nameOf(id) ?? '…'));
  const to = directory?.current?.id === settlement.toMemberId ? 'you' : name(settlement.toMemberId);
  const title = `${name(settlement.fromMemberId)} paid ${to}`;
  const detail = `${METHOD_LABELS[settlement.method]} · ${formatTime(new Date(settlement.paidAt))}`;
  return (
    <View
      style={styles.paymentRow}
      accessible
      accessibilityLabel={`Payment. ${title}, ${formatPHP(settlement.amountCentavos)}, ${detail}${
        voided ? ', voided' : ''
      }`}
      testID={`calendar-payment-${settlement.id}`}>
      <View style={styles.paymentIcon}>
        <Icon name="payment" size={24} color={colors.accent} />
      </View>
      <View style={styles.flex}>
        <AppText variant="bodyStrong" numberOfLines={1} style={voided ? styles.strike : null}>
          {title}
        </AppText>
        <AppText variant="footnote" tone="muted" numberOfLines={2}>
          {settlement.note ? `${detail}\n${settlement.note}` : detail}
        </AppText>
        {voided ? <StatusPill label="Voided" tone="danger" icon="void" /> : null}
      </View>
      <AppText
        variant="bodyStrong"
        numeric
        tone={voided ? 'muted' : 'default'}
        style={voided ? styles.strike : null}>
        {formatPHP(settlement.amountCentavos)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  filters: { gap: spacing.xs },
  chipRow: { flexDirection: 'row', flexWrap: 'nowrap', gap: spacing.xs },
  monthBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.xs,
    paddingTop: spacing.xs,
  },
  monthTitle: { flex: 1, textAlign: 'center' },
  weekRow: { flexDirection: 'row', paddingHorizontal: spacing.xs },
  weekday: { flex: 1, textAlign: 'center', paddingVertical: spacing.xxs },
  cell: {
    flex: 1,
    minHeight: touchTarget + 4,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  dayBubble: {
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
  bleed: { marginHorizontal: -screenPadding },
  bleedContent: { paddingHorizontal: screenPadding },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    marginTop: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  legendSpacer: { flex: 1 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: spacing.xs,
  },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: spacing.md },
  paymentRow: {
    minHeight: touchTarget + 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  paymentIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1, gap: 2 },
  strike: { textDecorationLine: 'line-through' },
});
