import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ErrorState, LoadingSkeleton, describeError } from '@/components/feedback';
import {
  AppText,
  Avatar,
  Button,
  Card,
  CategoryIcon,
  ConfirmDialog,
  Screen,
  SectionHeader,
  StatusPill,
  SummaryRow,
} from '@/components/ui';
import { CATEGORY_LABELS, describeSharing, expenseTitle } from '@/domain/labels';
import { formatPHP } from '@/domain/money';
import type { ID } from '@/domain/models';
import { canVoidRecord } from '@/domain/permissions';
import { useToast } from '@/providers/ToastProvider';
import { formatDateTime } from '@/utils/dates';
import { spacing, useColors } from '@/theme';

import { useMemberDirectory } from '../rooms/hooks';
import { useExpense, useVoidExpense } from './hooks';

export function ExpenseDetailScreen({ roomId, expenseId }: { roomId: ID; expenseId: ID }) {
  const colors = useColors();
  const toast = useToast();
  const expense = useExpense(roomId, expenseId);
  const { directory } = useMemberDirectory(roomId);
  const voidExpense = useVoidExpense(roomId);
  const [confirmVoid, setConfirmVoid] = useState(false);

  if (expense.isPending) {
    return (
      <Screen>
        <LoadingSkeleton lines={5} label="Loading expense" />
      </Screen>
    );
  }
  if (expense.isError) {
    return (
      <Screen>
        <ErrorState
          error={expense.error}
          onRetry={() => expense.refetch()}
          retrying={expense.isRefetching}
        />
      </Screen>
    );
  }

  const e = expense.data;
  const nameOf = (id: ID) =>
    directory?.current?.id === id ? 'You' : (directory?.nameOf(id) ?? 'Loading…');
  const payerName = nameOf(e.payerMemberId);
  const payerIsMe = e.payerMemberId === directory?.current?.id;
  const payerObject = payerIsMe ? 'you' : payerName;
  const payerPossessive = payerIsMe ? 'your' : `${payerName}'s`;
  const voided = e.status === 'voided';
  const base = Math.floor(e.amountCentavos / e.shares.length);
  const remainder = e.amountCentavos - base * e.shares.length;
  const mayVoid = !voided && canVoidRecord(directory?.current, e.createdByMemberId);

  return (
    <Screen testID="expense-detail">
      <Card tone={voided ? 'muted' : 'default'}>
        <View style={styles.hero}>
          <CategoryIcon category={e.category} size={48} />
          <View style={styles.flex}>
            <AppText variant="subhead" tone="secondary">
              {expenseTitle(e)}
            </AppText>
            <AppText
              variant="display"
              numeric
              style={voided ? styles.strike : null}
              testID="expense-detail-amount">
              {formatPHP(e.amountCentavos)}
            </AppText>
          </View>
        </View>
        {voided ? (
          <View style={styles.voided} accessibilityRole="alert">
            <StatusPill label="Voided" tone="danger" icon="void" />
            <AppText variant="footnote" tone="secondary">
              {`Voided by ${e.voidedByMemberId === directory?.current?.id ? 'you' : nameOf(e.voidedByMemberId ?? '')} on ${formatDateTime(
                e.voidedAt ?? e.createdAt,
              )}. It no longer affects balances but stays in the history.`}
            </AppText>
          </View>
        ) : null}
        <View style={styles.summary}>
          {e.description ? (
            <SummaryRow label="Category" value={CATEGORY_LABELS[e.category]} />
          ) : null}
          <SummaryRow label="Paid by" value={payerName} />
          {e.category === 'meralco' || e.splitMode === 'none' ? (
            <SummaryRow label="Type" value={describeSharing(e)} />
          ) : null}
          <SummaryRow label="Paid on" value={formatDateTime(e.paidAt)} />
          {e.externalReference ? (
            <SummaryRow label="Reference" value={e.externalReference} />
          ) : null}
          {e.note ? <SummaryRow label="Note" value={e.note} /> : null}
          <SummaryRow
            label="Recorded"
            value={`${nameOf(e.createdByMemberId)} · ${formatDateTime(e.createdAt)}`}
          />
        </View>
      </Card>

      <SectionHeader title={e.splitMode === 'none' ? 'No split' : 'How it was split'} />
      {e.splitMode === 'none' ? (
        <AppText variant="subhead" tone="secondary">
          {`${payerName} covered the full amount as ${payerIsMe ? 'your' : 'their'} turn, so nobody owes anything for it.`}
        </AppText>
      ) : (
        <AppText variant="subhead" tone="secondary">
          {`${formatPHP(e.amountCentavos)} ÷ ${e.shares.length} = ${formatPHP(base)} each`}
          {remainder > 0
            ? `. The extra ${formatPHP(remainder)} is part of ${payerPossessive} share.`
            : '.'}
          {' Shares are saved as they were on the day and never change later.'}
        </AppText>
      )}
      <Card padded={false}>
        {e.shares.map((share, index) => {
          const isPayer = share.memberId === e.payerMemberId;
          const name = nameOf(share.memberId);
          return (
            <View
              key={share.memberId}
              style={[
                styles.shareRow,
                index > 0
                  ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator }
                  : null,
              ]}
              accessible
              accessibilityLabel={
                isPayer
                  ? `${name}, payer, own share ${formatPHP(share.amountCentavos)} covered`
                  : `${name} ${name === 'You' ? 'owe' : 'owes'} ${payerObject} ${formatPHP(share.amountCentavos)}`
              }>
              <Avatar
                name={directory?.nameOf(share.memberId) ?? name}
                seed={share.memberId}
                size={32}
              />
              <View style={styles.flex}>
                <AppText variant="body">{name}</AppText>
                {isPayer ? (
                  <StatusPill label="Payer · share covered" tone="primary" />
                ) : (
                  <AppText variant="footnote" tone="secondary">
                    {`${name === 'You' ? 'Owe' : 'Owes'} ${payerObject}${voided ? ' (voided)' : ''}`}
                  </AppText>
                )}
              </View>
              <AppText variant="bodyStrong" numeric tone={voided ? 'muted' : 'default'}>
                {formatPHP(share.amountCentavos)}
              </AppText>
            </View>
          );
        })}
      </Card>

      {mayVoid ? (
        <Button
          title="Void this expense"
          icon="void"
          variant="destructive"
          onPress={() => setConfirmVoid(true)}
          testID="void-expense"
        />
      ) : null}
      {!voided && !mayVoid ? (
        <AppText variant="footnote" tone="muted">
          Only the room owner can void records.
        </AppText>
      ) : null}

      <ConfirmDialog
        visible={confirmVoid}
        title="Void this expense?"
        message={`${formatPHP(e.amountCentavos)} ${expenseTitle(e)} paid by ${payerObject}. It will stop counting toward balances, but it stays in the history as voided.`}
        confirmLabel="Void expense"
        destructive
        loading={voidExpense.isPending}
        onCancel={() => setConfirmVoid(false)}
        onConfirm={() => {
          if (!directory?.current || voidExpense.isPending) return;
          voidExpense.mutate(
            { expenseId: e.id, actorMemberId: directory.current.id },
            {
              onSuccess: () => {
                setConfirmVoid(false);
                toast.show('Expense voided');
              },
            },
          );
        }}>
        {voidExpense.error ? (
          <AppText variant="footnote" tone="danger" accessibilityRole="alert">
            {describeError(voidExpense.error).message}
          </AppText>
        ) : null}
      </ConfirmDialog>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1, gap: 2 },
  strike: { textDecorationLine: 'line-through' },
  voided: { gap: spacing.xs, marginTop: spacing.md },
  summary: { marginTop: spacing.md, gap: spacing.xxs },
  shareRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
});
