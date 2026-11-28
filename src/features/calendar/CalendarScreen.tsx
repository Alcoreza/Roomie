import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { Fragment, memo, useCallback, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, ReduceMotion } from 'react-native-reanimated';

import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback';
import {
  AppText,
  Button,
  Card,
  Icon,
  HeroCard,
  Screen,
  SelectField,
  type SelectOption,
  StatusPill,
} from '@/components/ui';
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
import { CATEGORY_SHORT_LABELS, METHOD_LABELS } from '@/domain/labels';
import {
  EXPENSE_CATEGORIES,
  type ExpenseCategory,
  type ID,
  type Settlement,
} from '@/domain/models';
import { formatPHP } from '@/domain/money';
import { fonts, radius, spacing, touchTarget, useColors } from '@/theme';
import { formatTime } from '@/utils/dates';

import { ExpenseRow } from '../expenses/ExpenseRow';
import { useExpenses } from '../expenses/hooks';
import { useMemberDirectory, type MemberDirectory } from '../rooms/hooks';
import { useSettlements } from '../settlements/hooks';

const KIND_FILTERS: SelectOption<CalendarKindFilter>[] = [
  { value: 'all', label: 'All' },
  { value: 'expenses', label: 'Expenses' },
  { value: 'payments', label: 'Payments' },
];

const CATEGORY_OPTIONS: SelectOption<ExpenseCategory | 'all'>[] = [
  { value: 'all', label: 'All' },
  ...EXPENSE_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_SHORT_LABELS[c] })),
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
const shortDayTitle = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric' });
const dayTitle = new Intl.DateTimeFormat('en-PH', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
});

// Strong ease-out (expo-animation skill): the new month settles in quickly.
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const monthEntering = FadeIn.duration(180).easing(EASE_OUT).reduceMotion(ReduceMotion.System);

/** Tint step for a day: thirds of the busiest day's total, so the month reads at a glance. */
function heatLevel(total: number, max: number): number {
  if (total <= 0 || max <= 0) return 0;
  return Math.min(3, Math.ceil((total / max) * 3));
}

/** White chevron button on the hero panel. */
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
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      testID={testID}
      style={({ pressed }) => [
        styles.heroArrow,
        { backgroundColor: colors.heroChip },
        pressed ? styles.pressed : null,
      ]}>
      <Icon name={icon} size={18} color={colors.onHero} />
    </Pressable>
  );
}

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
  const dayGroups = useMemo(() => {
    const groups: {
      key: string;
      day: number;
      weekday: string;
      total: number;
      entries: CalendarEntry[];
    }[] = [];
    for (const entry of visible) {
      const date = new Date(entry.at);
      const key = dayKey(date);
      let group = groups[groups.length - 1];
      if (!group || group.key !== key) {
        group = {
          key,
          day: date.getDate(),
          weekday: WEEKDAY_NAMES[date.getDay()]!.slice(0, 3).toUpperCase(),
          total: 0,
          entries: [],
        };
        groups.push(group);
      }
      group.entries.push(entry);
      const status = entry.kind === 'expense' ? entry.expense.status : entry.settlement.status;
      if (status === 'active') group.total += entry.amountCentavos;
    }
    return groups;
  }, [visible]);
  const visibleTotal = visible.reduce((sum, entry) => {
    const status = entry.kind === 'expense' ? entry.expense.status : entry.settlement.status;
    return status === 'active' ? sum + entry.amountCentavos : sum;
  }, 0);

  const monthStats = useMemo(() => {
    let spent = 0;
    let paidBack = 0;
    for (const entry of monthEntries) {
      const active =
        entry.kind === 'expense'
          ? entry.expense.status === 'active'
          : entry.settlement.status === 'active';
      if (!active) continue;
      if (entry.kind === 'expense') spent += entry.amountCentavos;
      else paidBack += entry.amountCentavos;
    }
    let maxDay = 0;
    let busiestKey: string | null = null;
    for (const [key, day] of byDay) {
      if (day.totalCentavos > maxDay) {
        maxDay = day.totalCentavos;
        busiestKey = key;
      }
    }
    const busiest = busiestKey ? shortDayTitle.format(new Date(`${busiestKey}T00:00:00`)) : null;
    return { spent, paidBack, maxDay, busiest };
  }, [monthEntries, byDay]);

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

      <View style={styles.filters} accessibilityRole="toolbar" accessibilityLabel="Filters">
        <SelectField
          label="Show"
          value={filters.kind}
          options={KIND_FILTERS}
          onChange={(value) => setFilter('kind', value)}
          testID="calendar-kind"
        />
        <SelectField
          label="Category"
          value={filters.category}
          options={CATEGORY_OPTIONS}
          onChange={(value) => setFilter('category', value)}
          // Payments have no category.
          disabled={filters.kind === 'payments'}
          testID="calendar-category"
        />
        <SelectField
          label="Person"
          value={filters.memberId}
          options={[
            { value: 'all', label: 'Everyone' },
            ...(directory?.active ?? []).map((m) => ({
              value: m.id,
              label: directory!.shortNameOf(m.id),
            })),
          ]}
          onChange={(value) => setFilter('memberId', value)}
          testID="calendar-member"
        />
      </View>

      <HeroCard testID="calendar-hero">
        <View style={styles.monthBar}>
          <HeroArrow
            icon="chevronLeft"
            label="Previous month"
            onPress={() => shiftMonth(-1)}
            testID="calendar-prev"
          />
          <AppText
            variant="title2"
            style={[styles.monthTitle, { color: colors.onHero }]}
            accessibilityRole="header"
            accessibilityLiveRegion="polite"
            testID="calendar-month-title">
            {monthName}
          </AppText>
          <HeroArrow
            icon="chevronRight"
            label="Next month"
            onPress={() => shiftMonth(1)}
            testID="calendar-next"
          />
        </View>
        <View style={styles.heroStats}>
          {[
            { label: 'Spent', value: formatPHP(monthStats.spent) },
            { label: 'Paid back', value: formatPHP(monthStats.paidBack) },
            { label: 'Busiest day', value: monthStats.busiest ?? 'None yet' },
          ].map((stat) => (
            <View
              key={stat.label}
              style={styles.heroStat}
              accessible
              accessibilityLabel={`${stat.label}: ${stat.value}`}>
              <AppText variant="caption" style={{ color: colors.onHeroMuted }} numberOfLines={1}>
                {stat.label}
              </AppText>
              <AppText
                variant="headline"
                numeric
                numberOfLines={1}
                adjustsFontSizeToFit
                style={{ color: colors.onHero }}>
                {stat.value}
              </AppText>
            </View>
          ))}
        </View>
        {!isCurrentMonth ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setSelectedDay(null);
              setCursor({ year: today.getFullYear(), month: today.getMonth() });
            }}
            style={({ pressed }) => [
              styles.todayButton,
              { backgroundColor: colors.heroChip },
              pressed ? styles.pressed : null,
            ]}
            testID="calendar-today">
            <AppText variant="subhead" style={{ color: colors.onHero, fontFamily: fonts.bodyBold }}>
              Back to today
            </AppText>
          </Pressable>
        ) : null}
      </HeroCard>

      <Card padded={false} testID="calendar-month">
        <View
          style={[styles.weekRow, styles.weekHeader]}
          importantForAccessibility="no-hide-descendants">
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
                    heat={heatLevel(byDay.get(dayKey(date))?.totalCentavos ?? 0, monthStats.maxDay)}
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
          <View style={styles.legendSpacer} />
          <View
            style={styles.legendItem}
            accessible
            accessibilityLabel="Darker days had more money recorded">
            <AppText variant="caption" tone="secondary">
              Less
            </AppText>
            {colors.heat.map((tint) => (
              <View key={tint} style={[styles.heatSwatch, { backgroundColor: tint }]} />
            ))}
            <AppText variant="caption" tone="secondary">
              More
            </AppText>
          </View>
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
        <View style={styles.groups} testID="calendar-list">
          {dayGroups.map((group) => (
            <View key={group.key} style={styles.group}>
              {selectedDay ? null : (
                <View style={styles.dayHeader}>
                  <View style={[styles.dateBadge, { backgroundColor: colors.primarySoft }]}>
                    <AppText
                      variant="caption"
                      style={{ color: colors.onPrimarySoft, fontFamily: fonts.bodyBold }}>
                      {group.weekday}
                    </AppText>
                    <AppText
                      variant="headline"
                      numeric
                      style={{ color: colors.onPrimarySoft, lineHeight: 20 }}>
                      {group.day}
                    </AppText>
                  </View>
                  <AppText variant="subhead" tone="secondary" style={styles.flex}>
                    {`${group.entries.length} ${group.entries.length === 1 ? 'record' : 'records'}`}
                  </AppText>
                  <AppText variant="subhead" tone="secondary" numeric>
                    {formatPHP(group.total)}
                  </AppText>
                </View>
              )}
              <Card padded={false}>
                {group.entries.map((entry, index) => (
                  <Fragment key={`${entry.kind}-${entry.id}`}>
                    {index > 0 ? (
                      <View style={[styles.divider, { backgroundColor: colors.separator }]} />
                    ) : null}
                    <EntryRow entry={entry} directory={directory} onOpenExpense={openExpense} />
                  </Fragment>
                ))}
              </Card>
            </View>
          ))}
        </View>
      )}
    </Screen>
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
  /** 0 for no money that day, then 1-3 by how much compared with the busiest day. */
  heat: number;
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
                  : heat > 0
                    ? colors.heat[heat - 1]
                    : pressed
                      ? colors.surfaceMuted
                      : 'transparent',
                opacity: pressed && !selected ? 0.8 : 1,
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
  filters: { flexDirection: 'row', gap: spacing.xs },
  heroArrow: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroStats: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md },
  heroStat: { flex: 1, gap: 2 },
  todayButton: {
    alignSelf: 'flex-start',
    marginTop: spacing.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs + 2,
    borderRadius: radius.full,
  },
  pressed: { opacity: 0.75 },
  heatSwatch: { width: 10, height: 10, borderRadius: 3 },
  monthBar: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  weekHeader: { paddingTop: spacing.sm },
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
  groups: { gap: spacing.md },
  group: { gap: spacing.xs },
  dayHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dateBadge: {
    width: 44,
    paddingVertical: spacing.xxs,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    alignItems: 'center',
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
