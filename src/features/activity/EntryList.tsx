import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { AppText, Card, Icon, motion, StatusPill } from '@/components/ui';
import { dayKey, type CalendarEntry } from '@/domain/calendar';
import { METHOD_LABELS } from '@/domain/labels';
import type { ID, Settlement } from '@/domain/models';
import { formatPHP } from '@/domain/money';
import { fonts, radius, spacing, touchTarget, useColors } from '@/theme';
import { formatTime } from '@/utils/dates';

import { ExpenseRow } from '../expenses/ExpenseRow';
import type { MemberDirectory } from '../rooms/hooks';

const WEEKDAY_SHORT = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

interface DayGroup {
  key: string;
  day: number;
  weekday: string;
  total: number;
  entries: CalendarEntry[];
}

function isActive(entry: CalendarEntry) {
  return (entry.kind === 'expense' ? entry.expense.status : entry.settlement.status) === 'active';
}

/** Entries (already newest first) grouped under one badge per day. */
function groupByDay(entries: readonly CalendarEntry[]): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const entry of entries) {
    const date = new Date(entry.at);
    const key = dayKey(date);
    let group = groups[groups.length - 1];
    if (!group || group.key !== key) {
      group = {
        key,
        day: date.getDate(),
        weekday: WEEKDAY_SHORT[date.getDay()]!,
        total: 0,
        entries: [],
      };
      groups.push(group);
    }
    group.entries.push(entry);
    if (isActive(entry)) group.total += entry.amountCentavos;
  }
  return groups;
}

/**
 * Expenses and payments grouped by day. Groups fade in and out as filters change, and the ones
 * that stay slide to their new place (layout transition), so the list never jumps.
 */
export function EntryList({
  entries,
  directory,
  onOpenExpense,
  showDayHeaders = true,
  testID,
}: {
  entries: readonly CalendarEntry[];
  directory: MemberDirectory | null | undefined;
  onOpenExpense: (id: string) => void;
  showDayHeaders?: boolean;
  testID?: string;
}) {
  const colors = useColors();
  const groups = useMemo(() => groupByDay(entries), [entries]);
  return (
    <View style={styles.groups} testID={testID}>
      {groups.map((group) => (
        <Animated.View
          key={group.key}
          entering={motion.fadeIn}
          exiting={motion.fadeOut}
          layout={motion.reflow}
          style={styles.group}>
          {showDayHeaders ? (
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
          ) : null}
          <Card padded={false}>
            {group.entries.map((entry, index) => (
              <Animated.View
                key={`${entry.kind}-${entry.id}`}
                entering={motion.fadeIn}
                exiting={motion.fadeOut}
                layout={motion.reflow}>
                {index > 0 ? (
                  <View style={[styles.divider, { backgroundColor: colors.separator }]} />
                ) : null}
                {entry.kind === 'expense' ? (
                  <ExpenseRow
                    expense={entry.expense}
                    payerName={
                      directory?.current?.id === entry.expense.payerMemberId
                        ? 'You'
                        : (directory?.nameOf(entry.expense.payerMemberId) ?? '…')
                    }
                    onPress={onOpenExpense}
                  />
                ) : (
                  <PaymentRow settlement={entry.settlement} directory={directory} />
                )}
              </Animated.View>
            ))}
          </Card>
        </Animated.View>
      ))}
    </View>
  );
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
      testID={`activity-payment-${settlement.id}`}>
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
  paymentIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
  strike: { textDecorationLine: 'line-through' },
});
