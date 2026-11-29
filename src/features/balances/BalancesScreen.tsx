import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { EmptyState, ErrorState, LoadingSkeleton, describeError } from '@/components/feedback';
import {
  AppText,
  BalanceCard,
  Button,
  Card,
  ConfirmDialog,
  ListRow,
  Screen,
  SectionHeader,
  StatusPill,
} from '@/components/ui';
import { METHOD_LABELS } from '@/domain/labels';
import { formatPHP } from '@/domain/money';
import type { ID, PairwiseBalance, Settlement } from '@/domain/models';
import { canRecordPayment, canVoidRecord } from '@/domain/permissions';
import { useToast } from '@/providers/ToastProvider';
import { formatShortDate } from '@/utils/dates';

import { useReminderCooldowns, useRemindedSet, useSendReminder } from '../notifications/hooks';
import { RemindersPrompt } from '../notifications/RemindersPrompt';
import { useMemberDirectory } from '../rooms/hooks';
import { useSettlements, useVoidSettlement } from '../settlements/hooks';
import { BalanceHero } from './BalanceHero';
import { useRoomBalances } from './hooks';
import { PairBreakdown } from './PairBreakdown';

const pairId = (b: PairwiseBalance) => `${b.debtorMemberId}>${b.creditorMemberId}`;

export function BalancesScreen({ roomId }: { roomId: ID }) {
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const balances = useRoomBalances(roomId);
  const settlements = useSettlements(roomId);
  const { directory } = useMemberDirectory(roomId);
  const voidSettlement = useVoidSettlement(roomId);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [toVoid, setToVoid] = useState<Settlement | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const cooldowns = useReminderCooldowns(roomId);
  const reminded = useRemindedSet(cooldowns.data);
  const sendReminder = useSendReminder(roomId);
  const [sendingTo, setSendingTo] = useState<ID | null>(null);

  const me = directory?.current?.id;
  const nameOf = (id: ID) => (id === me ? 'You' : (directory?.nameOf(id) ?? '…'));

  const refresh = async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ['rooms', roomId] });
    setRefreshing(false);
  };

  const recordPayment = (b: PairwiseBalance) =>
    router.push({
      pathname: '/settlements/new',
      params: { from: b.debtorMemberId, to: b.creditorMemberId, amount: String(b.amountCentavos) },
    });

  const remind = (b: PairwiseBalance) => {
    if (sendingTo) return;
    const name = nameOf(b.debtorMemberId);
    setSendingTo(b.debtorMemberId);
    sendReminder.mutate(b.debtorMemberId, {
      onSuccess: ({ status }) => {
        if (status === 'sent') toast.show(`Reminder sent to ${name}`);
        else if (status === 'cooldown') toast.show(`You already reminded ${name} today`, 'info');
        else if (status === 'unreachable') {
          toast.show(`${name} isn't getting reminders right now`, 'info');
        } else toast.show(`${name} is all settled up`, 'info');
      },
      onError: (error) => toast.show(describeError(error).message, 'error'),
      onSettled: () => setSendingTo(null),
    });
  };

  const renderBalance = (b: PairwiseBalance) => {
    const id = pairId(b);
    return (
      <BalanceCard
        key={id}
        debtor={{ id: b.debtorMemberId, name: nameOf(b.debtorMemberId) }}
        creditor={{ id: b.creditorMemberId, name: nameOf(b.creditorMemberId) }}
        amountCentavos={b.amountCentavos}
        currentMemberId={me ?? ''}
        expanded={expanded === id}
        onToggleDetails={() => setExpanded(expanded === id ? null : id)}
        details={
          <PairBreakdown
            roomId={roomId}
            debtorId={b.debtorMemberId}
            creditorId={b.creditorMemberId}
            nameOf={nameOf}
          />
        }
        // Others' balances are view-only: only the two people involved can record a payment.
        onRecordPayment={
          canRecordPayment(directory?.current, b.debtorMemberId, b.creditorMemberId)
            ? () => recordPayment(b)
            : undefined
        }
        onRemind={b.creditorMemberId === me ? () => remind(b) : undefined}
        remindState={
          reminded.has(b.debtorMemberId)
            ? 'sent'
            : sendingTo === b.debtorMemberId
              ? 'sending'
              : 'idle'
        }
        testID={`balance-${id}`}
      />
    );
  };

  let body: React.ReactNode;
  if (balances.isPending || !directory) {
    body = (
      <>
        <LoadingSkeleton lines={2} label="Loading balances" />
        <LoadingSkeleton lines={2} label="Loading balances" />
      </>
    );
  } else if (balances.isError) {
    body = (
      <ErrorState
        error={balances.error}
        onRetry={() => balances.refetch()}
        retrying={balances.isRefetching}
      />
    );
  } else if (balances.data.length === 0) {
    body = (
      <Card>
        <EmptyState
          icon="checkCircle"
          mascot="sleeping"
          title="Everyone is settled up"
          message="Nobody owes anyone right now. New expenses will show up here."
          testID="balances-settled"
        />
      </Card>
    );
  } else {
    const mine = balances.data.filter((b) => b.debtorMemberId === me || b.creditorMemberId === me);
    const others = balances.data.filter(
      (b) => b.debtorMemberId !== me && b.creditorMemberId !== me,
    );
    body = (
      <>
        <SectionHeader title="Between you and others" />
        {mine.length > 0 ? (
          mine.map(renderBalance)
        ) : (
          <Card>
            <AppText variant="subhead" tone="secondary">
              You are settled up with everyone.
            </AppText>
          </Card>
        )}
        {others.length > 0 ? (
          <>
            <SectionHeader title="Others in the room" />
            {others.map(renderBalance)}
          </>
        ) : null}
      </>
    );
  }

  const recentPayments = (settlements.data ?? []).slice(0, 10);

  return (
    <Screen edgeTop refreshing={refreshing} onRefresh={refresh} testID="balances-screen">
      <AppText variant="display" accessibilityRole="header">
        Balances
      </AppText>
      <BalanceHero roomId={roomId} memberId={me} />
      <RemindersPrompt />
      {body}

      <SectionHeader
        title="Payments"
        action={
          <Button
            title="Record payment"
            variant="ghost"
            size="sm"
            onPress={() => router.push('/settlements/new')}
          />
        }
      />
      {settlements.isPending ? (
        <LoadingSkeleton lines={2} label="Loading payments" />
      ) : settlements.isError ? (
        <ErrorState error={settlements.error} onRetry={() => settlements.refetch()} compact />
      ) : recentPayments.length === 0 ? (
        <Card>
          <EmptyState
            icon="payment"
            title="No payments recorded"
            message="When someone pays a roommate back in cash or by e-wallet, record it here."
            compact
          />
        </Card>
      ) : (
        <Card padded={false}>
          {recentPayments.map((s, index) => {
            const voided = s.status === 'voided';
            const mayVoid = !voided && canVoidRecord(directory?.current, s.createdByMemberId);
            return (
              <ListRow
                key={s.id}
                title={`${nameOf(s.fromMemberId)} paid ${nameOf(s.toMemberId) === 'You' ? 'you' : nameOf(s.toMemberId)} ${formatPHP(s.amountCentavos)}`}
                subtitle={`${METHOD_LABELS[s.method]} · ${formatShortDate(s.paidAt)}${s.note ? ` · ${s.note}` : ''}`}
                divider={index > 0}
                trailing={
                  voided ? <StatusPill label="Voided" tone="danger" icon="void" /> : undefined
                }
                onPress={mayVoid ? () => setToVoid(s) : undefined}
                accessibilityHint={mayVoid ? 'Lets you void this payment' : undefined}
              />
            );
          })}
        </Card>
      )}

      <ConfirmDialog
        visible={!!toVoid}
        title="Void this payment?"
        message={
          toVoid
            ? `${nameOf(toVoid.fromMemberId)} paid ${nameOf(toVoid.toMemberId)} ${formatPHP(
                toVoid.amountCentavos,
              )} via ${METHOD_LABELS[toVoid.method]}. Voiding adds it back to the balance. It stays in the history as voided.`
            : undefined
        }
        confirmLabel="Void payment"
        destructive
        loading={voidSettlement.isPending}
        onCancel={() => setToVoid(null)}
        onConfirm={() => {
          if (!toVoid || !me || voidSettlement.isPending) return;
          voidSettlement.mutate(
            { settlementId: toVoid.id, actorMemberId: me },
            {
              onSuccess: () => {
                setToVoid(null);
                toast.show('Payment voided');
              },
            },
          );
        }}>
        {voidSettlement.error ? (
          <AppText variant="footnote" tone="danger" accessibilityRole="alert">
            {describeError(voidSettlement.error).message}
          </AppText>
        ) : null}
      </ConfirmDialog>
    </Screen>
  );
}
