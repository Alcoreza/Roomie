import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { ErrorState, LoadingSkeleton, describeError } from '@/components/feedback';
import {
  AppText,
  Avatar,
  Button,
  Card,
  Chip,
  ConfirmDialog,
  DateTimeField,
  Icon,
  MemberPicker,
  MoneyField,
  Screen,
  SegmentedControl,
  SummaryRow,
  TextField,
  type Segment,
} from '@/components/ui';
import { amountOwed } from '@/domain/calculateBalances';
import { METHOD_LABELS } from '@/domain/labels';
import { SETTLEMENT_METHODS, type ID } from '@/domain/models';
import { centavosToInputString, formatPHP, parsePesoInput } from '@/domain/money';
import {
  LIMITS,
  settlementFormSchema,
  type SettlementFormInput,
  type SettlementFormOutput,
} from '@/domain/schemas';
import { useToast } from '@/providers/ToastProvider';
import { formatDateTime } from '@/utils/dates';
import { newIdempotencyKey } from '@/utils/idempotency';
import { spacing, useColors } from '@/theme';

import { useRoomBalances } from '../balances/hooks';
import { useMemberDirectory, type MemberDirectory } from '../rooms/hooks';
import { useCreateSettlement } from './hooks';

type Direction = 'paid' | 'received';

const DIRECTIONS: Segment<Direction>[] = [
  { value: 'paid', label: 'I paid' },
  { value: 'received', label: 'I got paid' },
];

export interface SettlementPrefill {
  fromMemberId?: ID;
  toMemberId?: ID;
  amountCentavos?: number;
}

export function RecordSettlementScreen({
  roomId,
  prefill,
}: {
  roomId: ID;
  prefill: SettlementPrefill;
}) {
  const { directory, isPending, error, refetch, isRefetching } = useMemberDirectory(roomId);
  if (isPending) {
    return (
      <Screen>
        <LoadingSkeleton lines={4} label="Loading roommates" />
      </Screen>
    );
  }
  if (error || !directory?.current) {
    return (
      <Screen>
        <ErrorState error={error} onRetry={() => refetch()} retrying={isRefetching} />
      </Screen>
    );
  }
  return <SettlementForm roomId={roomId} directory={directory} prefill={prefill} />;
}

function SettlementForm({
  roomId,
  directory,
  prefill,
}: {
  roomId: ID;
  directory: MemberDirectory;
  prefill: SettlementPrefill;
}) {
  const router = useRouter();
  const toast = useToast();
  const colors = useColors();
  const current = directory.current!;
  const balances = useRoomBalances(roomId);
  const createSettlement = useCreateSettlement(roomId);
  const [idempotencyKey] = useState(newIdempotencyKey);
  // Synchronous guard: a fast double tap fires twice before React re-renders.
  const inFlight = useRef(false);
  const [confirming, setConfirming] = useState<SettlementFormOutput | null>(null);

  // Only the two people in a payment can record it: you either paid someone or got paid.
  // A prefill from a balance card names both people, so the pair is locked. A prefill that
  // doesn't include you is ignored.
  const others = directory.active.filter((m) => m.id !== current.id);
  const isOther = (id?: ID): id is ID => !!id && others.some((m) => m.id === id);
  const prefillFrom = prefill.fromMemberId;
  const prefillTo = prefill.toMemberId;
  const locked =
    (prefillFrom === current.id && isOther(prefillTo)) ||
    (prefillTo === current.id && isOther(prefillFrom));
  const prefillOther =
    prefillFrom === current.id && isOther(prefillTo)
      ? prefillTo
      : prefillTo === current.id && isOther(prefillFrom)
        ? prefillFrom
        : undefined;
  const [direction, setDirection] = useState<Direction>(
    prefillTo === current.id && isOther(prefillFrom) ? 'received' : 'paid',
  );
  const [otherId, setOtherId] = useState<ID>(prefillOther ?? others[0]?.id ?? '');
  const pairFor = (d: Direction, other: ID) =>
    d === 'paid'
      ? { fromMemberId: current.id, toMemberId: other }
      : { fromMemberId: other, toMemberId: current.id };

  const { control, handleSubmit, setValue } = useForm<
    SettlementFormInput,
    unknown,
    SettlementFormOutput
  >({
    resolver: zodResolver(settlementFormSchema),
    mode: 'onTouched',
    defaultValues: {
      ...pairFor(direction, otherId),
      amount: prefill.amountCentavos ? centavosToInputString(prefill.amountCentavos) : '',
      method: 'cash',
      paidAt: new Date(),
      note: '',
    },
  });

  const [fromId, toId, amountText] = useWatch({
    control,
    name: ['fromMemberId', 'toMemberId', 'amount'],
  });
  const owed = balances.data && fromId && toId ? amountOwed(balances.data, fromId, toId) : null;
  const entered = parsePesoInput(amountText);
  // Product decision 1: payments can't exceed what is currently owed.
  const overpay = owed !== null && entered !== null && entered > owed;

  const pickerMembers = useMemo(
    () => others.map((m) => ({ id: m.id, displayName: m.displayName })),
    [others],
  );
  const choose = (d: Direction, other: ID) => {
    setDirection(d);
    setOtherId(other);
    const pair = pairFor(d, other);
    setValue('fromMemberId', pair.fromMemberId);
    setValue('toMemberId', pair.toMemberId, { shouldValidate: true });
  };

  const nameOf = (id: ID) => (id === current.id ? 'You' : directory.nameOf(id));

  const save = () => {
    if (!confirming || createSettlement.isPending || inFlight.current) return;
    inFlight.current = true;
    createSettlement.mutate(
      {
        roomId,
        fromMemberId: confirming.fromMemberId,
        toMemberId: confirming.toMemberId,
        amountCentavos: confirming.amount,
        method: confirming.method,
        paidAt: confirming.paidAt.toISOString(),
        note: confirming.note,
        createdByMemberId: current.id,
        idempotencyKey,
      },
      {
        onSettled: () => {
          inFlight.current = false;
        },
        onSuccess: (s) => {
          setConfirming(null);
          toast.show(`Payment of ${formatPHP(s.amountCentavos)} recorded`);
          if (router.canGoBack()) router.back();
          else router.replace('/balances');
        },
      },
    );
  };

  const submitError = createSettlement.error ? describeError(createSettlement.error) : null;

  return (
    <Screen
      testID="settlement-form"
      footer={
        <Button
          title="Review payment"
          size="lg"
          onPress={handleSubmit((values) => {
            if (!overpay) setConfirming(values);
          })}
          disabled={overpay}
          testID="settlement-review"
        />
      }>
      {locked ? (
        <Card testID="settlement-parties">
          <View style={styles.parties}>
            <Avatar name={directory.nameOf(otherId)} seed={otherId} />
            <AppText variant="bodyStrong" style={styles.flex}>
              {direction === 'paid'
                ? `You paid ${directory.nameOf(otherId)}`
                : `${directory.nameOf(otherId)} paid you`}
            </AppText>
          </View>
        </Card>
      ) : (
        <>
          <SegmentedControl
            segments={DIRECTIONS}
            value={direction}
            onChange={(d) => choose(d, otherId)}
            accessibilityLabel="Who paid"
            testID="settlement-direction"
          />
          <MemberPicker
            mode="single"
            label={direction === 'paid' ? 'Who you paid' : 'Who paid you'}
            members={pickerMembers}
            value={otherId}
            onChange={(id) => choose(direction, id)}
            testID="settlement-person"
          />
        </>
      )}

      <Controller
        control={control}
        name="amount"
        render={({ field, fieldState }) => (
          <MoneyField
            label="Amount paid"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            helper={
              owed !== null
                ? owed > 0
                  ? `${nameOf(fromId)} currently ${fromId === current.id ? 'owe' : 'owes'} ${nameOf(toId)} ${formatPHP(owed)}`
                  : `${nameOf(fromId)} ${fromId === current.id ? "don't" : "doesn't"} owe ${nameOf(toId)} anything right now`
                : undefined
            }
            testID="settlement-amount"
          />
        )}
      />
      {owed !== null && owed > 0 && entered !== owed ? (
        <Button
          title={`Use full amount (${formatPHP(owed)})`}
          variant="ghost"
          onPress={() => setValue('amount', centavosToInputString(owed), { shouldValidate: true })}
          style={styles.fullAmount}
        />
      ) : null}
      {overpay ? (
        <Card tone="negative" testID="overpay-warning">
          <View style={styles.warning}>
            <Icon name="warning" size={18} color={colors.negative} />
            <AppText variant="subhead" style={styles.flex} accessibilityRole="alert">
              {owed === 0
                ? `Nothing is owed between ${nameOf(fromId)} and ${nameOf(toId)} right now, so there's no payment to record.`
                : `This is more than the ${formatPHP(owed ?? 0)} currently owed. Payments can't be more than what is owed.`}
            </AppText>
          </View>
        </Card>
      ) : null}

      <Controller
        control={control}
        name="method"
        render={({ field }) => (
          <View
            style={styles.group}
            accessibilityRole="radiogroup"
            accessibilityLabel="Payment method">
            <AppText variant="subhead" tone="secondary">
              Method
            </AppText>
            <View style={styles.chips}>
              {SETTLEMENT_METHODS.map((m) => (
                <Chip
                  key={m}
                  label={METHOD_LABELS[m]}
                  selected={field.value === m}
                  onPress={() => field.onChange(m)}
                  testID={`method-${m}`}
                />
              ))}
            </View>
          </View>
        )}
      />

      <Controller
        control={control}
        name="paidAt"
        render={({ field, fieldState }) => (
          <DateTimeField
            label="Paid on"
            value={field.value}
            onChange={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="note"
        render={({ field, fieldState }) => (
          <TextField
            label="Note or reference"
            optional
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            maxLength={LIMITS.noteMax}
            helper="Never enter e-wallet PINs, OTPs or passwords."
            testID="settlement-note"
          />
        )}
      />

      <ConfirmDialog
        visible={!!confirming}
        title="Record this payment?"
        message="Both of you will see it right away. It reduces the balance but never changes the original expenses."
        confirmLabel="Record payment"
        loading={createSettlement.isPending}
        onCancel={() => {
          if (!createSettlement.isPending) setConfirming(null);
        }}
        onConfirm={save}
        testID="settlement-confirm">
        {confirming ? (
          <View style={styles.summary}>
            <SummaryRow label="From" value={nameOf(confirming.fromMemberId)} />
            <SummaryRow label="To" value={nameOf(confirming.toMemberId)} />
            <SummaryRow label="Amount" value={formatPHP(confirming.amount)} strong />
            <SummaryRow label="Method" value={METHOD_LABELS[confirming.method]} />
            <SummaryRow label="Paid on" value={formatDateTime(confirming.paidAt.toISOString())} />
            {confirming.note ? <SummaryRow label="Note" value={confirming.note} /> : null}
            <SummaryRow label="Recorded by" value="You" />
            {submitError ? (
              <AppText variant="footnote" tone="danger" accessibilityRole="alert">
                {`${submitError.title}. ${submitError.message}`}
              </AppText>
            ) : null}
          </View>
        ) : null}
      </ConfirmDialog>
    </Screen>
  );
}

const styles = StyleSheet.create({
  parties: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  group: { gap: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  warning: { flexDirection: 'row', gap: spacing.xs, alignItems: 'flex-start' },
  flex: { flex: 1 },
  fullAmount: { alignSelf: 'flex-start', marginTop: -spacing.xs },
  summary: { gap: spacing.xxs },
});
