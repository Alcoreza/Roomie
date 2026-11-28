import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback';
import {
  AppText,
  Button,
  motion,
  Screen,
  SegmentedControl,
  SelectField,
  type Segment,
  type SelectOption,
} from '@/components/ui';
import {
  buildCalendarEntries,
  dayKey,
  DEFAULT_CALENDAR_FILTERS,
  entriesInMonth,
  summarizeByDay,
  type CalendarFilters,
  type CalendarKindFilter,
} from '@/domain/calendar';
import { summarizeCategories } from '@/domain/insights';
import { CATEGORY_SHORT_LABELS } from '@/domain/labels';
import { EXPENSE_CATEGORIES, type Expense, type ExpenseCategory, type ID } from '@/domain/models';
import { formatPHP } from '@/domain/money';
import { spacing } from '@/theme';

import { useExpenses } from '../expenses/hooks';
import { useMemberDirectory } from '../rooms/hooks';
import { useSettlements } from '../settlements/hooks';
import { EntryList } from './EntryList';
import { MonthCalendar } from './MonthCalendar';
import { MonthPanel, type MonthStats } from './MonthPanel';

type ActivityView = 'list' | 'calendar';

const VIEWS: Segment<ActivityView>[] = [
  { value: 'list', label: 'List', icon: 'history' },
  { value: 'calendar', label: 'Calendar', icon: 'calendar' },
];

const KIND_OPTIONS: SelectOption<CalendarKindFilter>[] = [
  { value: 'all', label: 'All' },
  { value: 'expenses', label: 'Expenses' },
  { value: 'payments', label: 'Payments' },
];

const CATEGORY_OPTIONS: SelectOption<ExpenseCategory | 'all'>[] = [
  { value: 'all', label: 'All' },
  ...EXPENSE_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_SHORT_LABELS[c] })),
];

const monthTitle = new Intl.DateTimeFormat('en-PH', { month: 'long', year: 'numeric' });
const dayTitle = new Intl.DateTimeFormat('en-PH', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
});

/**
 * Everything the room has paid, one month at a time: expenses and payments as a day-by-day
 * list or on a calendar. Both views share the month, the filters and the summary panel.
 */
export function ActivityScreen({ roomId }: { roomId: ID }) {
  const router = useRouter();
  const expenses = useExpenses(roomId);
  const settlements = useSettlements(roomId);
  const { directory } = useMemberDirectory(roomId);
  const [today] = useState(() => new Date());
  const [view, setView] = useState<ActivityView>('list');
  const [cursor, setCursor] = useState(() => ({
    year: today.getFullYear(),
    month: today.getMonth(),
  }));
  const [direction, setDirection] = useState<1 | -1>(1);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [filters, setFilters] = useState<CalendarFilters>(DEFAULT_CALENDAR_FILTERS);
  const memberId = directory?.current?.id;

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

  const stats = useMemo<MonthStats | null>(() => {
    if (!expenses.data || !settlements.data) return null;
    let spent = 0;
    let myShare = 0;
    let paidBack = 0;
    const monthExpenses: Expense[] = [];
    for (const entry of monthEntries) {
      if (entry.kind === 'expense') {
        if (entry.expense.status !== 'active') continue;
        spent += entry.amountCentavos;
        myShare += entry.expense.shares.find((s) => s.memberId === memberId)?.amountCentavos ?? 0;
        monthExpenses.push(entry.expense);
      } else if (entry.settlement.status === 'active') {
        paidBack += entry.amountCentavos;
      }
    }
    const categories = summarizeCategories(monthExpenses, new Date(cursor.year, cursor.month, 15));
    return { spent, myShare, paidBack, categories };
  }, [expenses.data, settlements.data, monthEntries, memberId, cursor]);

  const shiftMonth = (delta: 1 | -1) => {
    setDirection(delta);
    setSelectedDay(null);
    setCursor(({ year, month }) => {
      const d = new Date(year, month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };
  const isCurrentMonth = cursor.year === today.getFullYear() && cursor.month === today.getMonth();
  const backToToday = () => {
    const ahead =
      cursor.year > today.getFullYear() ||
      (cursor.year === today.getFullYear() && cursor.month > today.getMonth());
    setDirection(ahead ? -1 : 1);
    setSelectedDay(null);
    setCursor({ year: today.getFullYear(), month: today.getMonth() });
  };

  const setFilter = <K extends keyof CalendarFilters>(key: K, value: CalendarFilters[K]) =>
    setFilters((current) => {
      const next = { ...current, [key]: value };
      // Categories belong to expenses: picking "Payments" clears the category.
      if (key === 'kind' && value === 'payments') next.category = 'all';
      return next;
    });
  const filtered =
    filters.kind !== 'all' || filters.category !== 'all' || filters.memberId !== 'all';

  const selectDay = useCallback(
    (key: string) => setSelectedDay((current) => (current === key ? null : key)),
    [],
  );
  const openExpense = useCallback((id: string) => router.push(`/expenses/${id}`), [router]);

  const daySelected = view === 'calendar' && selectedDay !== null;
  const visible = daySelected
    ? monthEntries.filter((e) => dayKey(new Date(e.at)) === selectedDay)
    : monthEntries;
  const visibleTotal = visible.reduce((sum, entry) => {
    const status = entry.kind === 'expense' ? entry.expense.status : entry.settlement.status;
    return status === 'active' ? sum + entry.amountCentavos : sum;
  }, 0);
  const monthDate = new Date(cursor.year, cursor.month, 1);
  const monthName = monthTitle.format(monthDate);
  const listTitle = daySelected
    ? dayTitle.format(new Date(`${selectedDay}T00:00:00`))
    : `All of ${monthName.split(' ')[0]}`;

  const loading = expenses.isPending || settlements.isPending;
  const error = expenses.error ?? settlements.error;

  return (
    <Screen
      edgeTop
      testID="activity-screen"
      refreshing={expenses.isRefetching || settlements.isRefetching}
      onRefresh={() => {
        void expenses.refetch();
        void settlements.refetch();
      }}>
      <View style={styles.header}>
        <AppText variant="display" accessibilityRole="header" style={styles.flex}>
          Activity
        </AppText>
        <Button
          title="Add expense"
          icon="add"
          size="md"
          onPress={() => router.push('/expenses/new')}
          testID="activity-add-expense"
        />
      </View>

      <SegmentedControl
        segments={VIEWS}
        value={view}
        onChange={setView}
        accessibilityLabel="View"
        testID="activity-view"
      />

      <View style={styles.filters} accessibilityLabel="Filters">
        <SelectField
          label="Show"
          value={filters.kind}
          options={KIND_OPTIONS}
          onChange={(value) => setFilter('kind', value)}
          testID="activity-kind"
        />
        <SelectField
          label="Category"
          value={filters.category}
          options={CATEGORY_OPTIONS}
          onChange={(value) => setFilter('category', value)}
          // Payments have no category.
          disabled={filters.kind === 'payments'}
          testID="activity-category"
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
          testID="activity-member"
        />
      </View>

      <MonthPanel
        monthName={monthName}
        monthKey={`${cursor.year}-${cursor.month}`}
        direction={direction}
        stats={stats}
        onPrev={() => shiftMonth(-1)}
        onNext={() => shiftMonth(1)}
        onToday={isCurrentMonth ? undefined : backToToday}
      />

      {/* Switching views crossfades; tabs of the same screen never slide. */}
      {view === 'calendar' ? (
        <Animated.View key="calendar" entering={motion.fadeIn}>
          <MonthCalendar
            year={cursor.year}
            month={cursor.month}
            direction={direction}
            byDay={byDay}
            selectedDay={selectedDay}
            todayKey={dayKey(today)}
            onSelectDay={selectDay}
          />
        </Animated.View>
      ) : null}

      <View style={styles.listHeader}>
        <Animated.View key={listTitle} entering={motion.fadeIn} style={styles.flex}>
          <AppText variant="headline" accessibilityRole="header" testID="activity-list-title">
            {listTitle}
          </AppText>
        </Animated.View>
        {visible.length > 0 ? (
          <AppText variant="subhead" tone="secondary" numeric>
            {formatPHP(visibleTotal)}
          </AppText>
        ) : null}
      </View>

      {loading ? (
        <LoadingSkeleton lines={3} label="Loading activity" />
      ) : error ? (
        <ErrorState
          error={error}
          onRetry={() => {
            void expenses.refetch();
            void settlements.refetch();
          }}
        />
      ) : visible.length === 0 ? (
        <Animated.View entering={motion.fadeIn}>
          <EmptyState
            icon={view === 'calendar' ? 'calendar' : 'history'}
            title={daySelected ? 'Nothing on this day' : 'Nothing this month'}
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
            testID="activity-empty"
          />
        </Animated.View>
      ) : (
        <EntryList
          entries={visible}
          directory={directory}
          onOpenExpense={openExpense}
          showDayHeaders={!daySelected}
          testID="activity-list"
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  filters: { flexDirection: 'row', gap: spacing.xs },
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: spacing.xs,
  },
});
