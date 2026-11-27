import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { ErrorState, LoadingSkeleton, describeError } from '@/components/feedback';
import {
  AppText,
  Button,
  Card,
  Chip,
  ConfirmDialog,
  DateTimeField,
  Icon,
  IconButton,
  MemberPicker,
  MoneyField,
  Screen,
  SummaryRow,
  TextField,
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

  const activeIds = directory.active.map((m) => m.id);
  const validPrefill = (id?: ID) => (id && activeIds.includes(id) ? id : undefined);
  const defaultFrom = validPrefill(prefill.fromMemberId) ?? current.id;
  const defaultTo =
    validPrefill(prefill.toMemberId) ??
    directory.active.find((m) => m.id !== defaultFrom)?.id ??
    '';

  const { control, handleSubmit, setValue, getValues } = useForm<
    SettlementFormInput,
    unknown,
    SettlementFormOutput
  >({
    resolver: zodResolver(settlementFormSchema),
    mode: 'onTouched',
    defaultValues: {
      fromMemberId: defaultFrom,
      toMemberId: defaultTo,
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
  const overpay = owed !== null && entered !== null && entered > owed;

  const members = useMemo(
    () =>
      directory.active.map((m) => ({
        id: m.id,
        displayName: m.displayName,
        detail: m.id === current.id ? 'You' : undefined,
      })),
    [directory.active, current.id],
  );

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
          onPress={handleSubmit((values) => setConfirming(values))}
          testID="settlement-review"
        />
      }>
      <AppText variant="body" tone="secondary">
        Record money that was paid outside the app, for example in cash or by GCash. MyRoomie never
        moves money.
      </AppText>

      <Controller
        control={control}
        name="fromMemberId"
        render={({ field }) => (
          <MemberPicker
            mode="single"
            label="Who paid"
            members={members}
            value={field.value}
            onChange={(id) => {
              field.onChange(id);
              if (getValues('toMemberId') === id) {
                setValue('toMemberId', directory.active.find((m) => m.id !== id)?.id ?? '');
              }
            }}
            testID="settlement-from"
          />
        )}
      />
      <View style={styles.swapRow}>
        <IconButton
          icon="swap"
          accessibilityLabel="Swap who paid and who received"
          onPress={() => {
            const from = getValues('fromMemberId');
            setValue('fromMemberId', getValues('toMemberId'));
            setValue('toMemberId', from, { shouldValidate: true });
          }}
        />
      </View>
      <Controller
        control={control}
        name="toMemberId"
        render={({ field, fieldState }) => (
          <MemberPicker
            mode="single"
            label="Who received it"
            members={members}
            value={field.value}
            onChange={field.onChange}
            disabledIds={fromId ? [fromId] : []}
            error={fieldState.error?.message}
            testID="settlement-to"
          />
        )}
      />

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
            <AppText variant="subhead" style={styles.flex}>
              {`This is more than the ${formatPHP(owed ?? 0)} currently owed. The extra ${formatPHP(
                (entered ?? 0) - (owed ?? 0),
              )} will count as credit: ${nameOf(toId)} will owe ${nameOf(fromId) === 'You' ? 'you' : nameOf(fromId)} that amount.`}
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
            {overpay ? (
              <AppText variant="footnote" tone="negative">
                Heads up: this is more than is currently owed, so the extra becomes credit.
              </AppText>
            ) : null}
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
  swapRow: { alignItems: 'center', marginVertical: -spacing.xs },
  group: { gap: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  warning: { flexDirection: 'row', gap: spacing.xs, alignItems: 'flex-start' },
  flex: { flex: 1 },
  fullAmount: { alignSelf: 'flex-start', marginTop: -spacing.xs },
  summary: { gap: spacing.xxs },
});
