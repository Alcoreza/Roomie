import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { ErrorState, LoadingSkeleton, describeError } from '@/components/feedback';
import {
  AppText,
  Button,
  Chip,
  ConfirmDialog,
  DateTimeField,
  MemberPicker,
  MoneyField,
  Screen,
  SummaryRow,
  TextField,
} from '@/components/ui';
import { CATEGORY_LABELS } from '@/domain/labels';
import { EXPENSE_CATEGORIES, type ExpenseCategory, type ID } from '@/domain/models';
import { formatPHP, parsePesoInput } from '@/domain/money';
import {
  expenseFormSchema,
  LIMITS,
  type ExpenseFormInput,
  type ExpenseFormOutput,
} from '@/domain/schemas';
import { splitExpenseEqually } from '@/domain/splitExpense';
import { newIdempotencyKey } from '@/utils/idempotency';
import { formatDateTime } from '@/utils/dates';
import { useToast } from '@/providers/ToastProvider';
import { spacing } from '@/theme';

import { useMemberDirectory, type MemberDirectory } from '../rooms/hooks';
import { useCreateExpense } from './hooks';
import { SplitPreview } from './SplitPreview';

export interface ExpenseFormProps {
  roomId: ID;
  /** Meralco quick action fixes the category; the general form lets people choose. */
  fixedCategory?: ExpenseCategory;
}

export function ExpenseForm({ roomId, fixedCategory }: ExpenseFormProps) {
  const { directory, isPending, error, refetch, isRefetching } = useMemberDirectory(roomId);

  if (isPending) {
    return (
      <Screen>
        <LoadingSkeleton lines={4} label="Loading roommates" />
      </Screen>
    );
  }
  if (error || !directory) {
    return (
      <Screen>
        <ErrorState error={error} onRetry={() => refetch()} retrying={isRefetching} />
      </Screen>
    );
  }
  if (!directory.current) {
    return (
      <Screen>
        <ErrorState error={new Error('not a member')} />
      </Screen>
    );
  }
  return <ExpenseFormInner roomId={roomId} directory={directory} fixedCategory={fixedCategory} />;
}

const NON_MERALCO = EXPENSE_CATEGORIES.filter((c) => c !== 'meralco');

function ExpenseFormInner({
  roomId,
  directory,
  fixedCategory,
}: ExpenseFormProps & { directory: MemberDirectory }) {
  const router = useRouter();
  const toast = useToast();
  const createExpense = useCreateExpense(roomId);
  const current = directory.current!;
  // One key per form visit: a double tap or retry can never create two expenses.
  const [idempotencyKey] = useState(newIdempotencyKey);
  // Synchronous guard: a fast double tap fires twice before React re-renders.
  const inFlight = useRef(false);
  const [confirming, setConfirming] = useState<ExpenseFormOutput | null>(null);

  const { control, handleSubmit, formState, setValue, getValues } = useForm<
    ExpenseFormInput,
    unknown,
    ExpenseFormOutput
  >({
    resolver: zodResolver(expenseFormSchema),
    mode: 'onTouched',
    defaultValues: {
      category: fixedCategory ?? 'water',
      amount: '',
      payerMemberId: current.id,
      paidAt: new Date(),
      participantMemberIds: directory.active.map((m) => m.id),
      note: '',
      externalReference: '',
    },
  });

  const [amountText, payerId, participantIds, category] = useWatch({
    control,
    name: ['amount', 'payerMemberId', 'participantMemberIds', 'category'],
  });

  const preview = useMemo(() => {
    const total = parsePesoInput(amountText);
    if (total === null || total <= 0) return { shares: null, total: null, hint: undefined };
    if (participantIds.length === 0) {
      return { shares: null, total, hint: 'Choose at least one person to split with.' };
    }
    if (!participantIds.includes(payerId)) {
      return { shares: null, total, hint: 'Include the person who paid in the split.' };
    }
    try {
      return {
        shares: splitExpenseEqually(total, participantIds, payerId),
        total,
        hint: undefined,
      };
    } catch {
      return { shares: null, total, hint: undefined };
    }
  }, [amountText, participantIds, payerId]);

  const members = directory.active.map((m) => ({
    id: m.id,
    displayName: m.displayName,
    detail: m.id === current.id ? 'You' : undefined,
  }));

  const isMeralco = (fixedCategory ?? category) === 'meralco';

  const openConfirm = handleSubmit((values) => setConfirming(values));

  const save = () => {
    if (!confirming || createExpense.isPending || inFlight.current) return;
    inFlight.current = true;
    createExpense.mutate(
      {
        roomId,
        category: confirming.category,
        amountCentavos: confirming.amount,
        payerMemberId: confirming.payerMemberId,
        paidAt: confirming.paidAt.toISOString(),
        participantMemberIds: confirming.participantMemberIds,
        note: confirming.note,
        externalReference: confirming.externalReference,
        createdByMemberId: current.id,
        idempotencyKey,
      },
      {
        onSettled: () => {
          inFlight.current = false;
        },
        onSuccess: (expense) => {
          setConfirming(null);
          toast.show(
            expense.category === 'meralco'
              ? `Meralco load of ${formatPHP(expense.amountCentavos)} added`
              : `${CATEGORY_LABELS[expense.category]} expense added`,
          );
          if (router.canGoBack()) router.back();
          else router.replace('/home');
        },
      },
    );
  };

  const submitError = createExpense.error ? describeError(createExpense.error) : null;

  return (
    <Screen
      testID="expense-form"
      footer={
        <Button
          title={isMeralco ? 'Review Meralco load' : 'Review expense'}
          size="lg"
          onPress={openConfirm}
          disabled={formState.isSubmitted && !formState.isValid}
          testID="expense-review"
        />
      }>
      {fixedCategory ? null : (
        <Controller
          control={control}
          name="category"
          render={({ field }) => (
            <View style={styles.group} accessibilityRole="radiogroup" accessibilityLabel="Category">
              <AppText variant="subhead" tone="secondary">
                Category
              </AppText>
              <View style={styles.chips}>
                {NON_MERALCO.map((c) => (
                  <Chip
                    key={c}
                    label={CATEGORY_LABELS[c]}
                    selected={field.value === c}
                    onPress={() => field.onChange(c)}
                  />
                ))}
              </View>
              <AppText variant="footnote" tone="muted">
                For Meralco load, use Add Meralco Load on Home.
              </AppText>
            </View>
          )}
        />
      )}

      <Controller
        control={control}
        name="amount"
        render={({ field, fieldState }) => (
          <MoneyField
            label={isMeralco ? 'Load amount' : 'Amount'}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            autoFocus
            testID="expense-amount"
          />
        )}
      />

      <Controller
        control={control}
        name="payerMemberId"
        render={({ field }) => (
          <MemberPicker
            mode="single"
            label="Paid by"
            members={members}
            value={field.value}
            onChange={(id) => {
              field.onChange(id);
              // Keep the payer in the split; they are almost always a participant.
              const ids = getValues('participantMemberIds');
              if (!ids.includes(id)) {
                setValue(
                  'participantMemberIds',
                  directory.active.map((m) => m.id).filter((x) => x === id || ids.includes(x)),
                  { shouldValidate: formState.isSubmitted },
                );
              }
            }}
            testID="expense-payer"
          />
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
            testID="expense-paid-at"
          />
        )}
      />

      <Controller
        control={control}
        name="participantMemberIds"
        render={({ field, fieldState }) => (
          <MemberPicker
            mode="multiple"
            label="Split equally between"
            members={members}
            value={field.value}
            onChange={field.onChange}
            error={fieldState.error?.message}
            testID="expense-participants"
          />
        )}
      />

      <SplitPreview
        shares={preview.shares}
        totalCentavos={preview.total}
        payerMemberId={payerId}
        nameOf={directory.nameOf}
        currentMemberId={current.id}
        hint={preview.hint}
      />

      <Controller
        control={control}
        name="externalReference"
        render={({ field, fieldState }) => (
          <TextField
            label={isMeralco ? 'Meralco reference number' : 'Reference number'}
            optional
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            maxLength={LIMITS.referenceMax}
            autoCapitalize="characters"
            autoCorrect={false}
            helper="From your receipt or app. Never enter account passwords or PINs."
            testID="expense-reference"
          />
        )}
      />
      <Controller
        control={control}
        name="note"
        render={({ field, fieldState }) => (
          <TextField
            label="Note"
            optional
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            maxLength={LIMITS.noteMax}
            multiline
            helper={`${(field.value ?? '').length}/${LIMITS.noteMax}`}
            testID="expense-note"
          />
        )}
      />

      <ConfirmDialog
        visible={!!confirming}
        title={isMeralco ? 'Add this Meralco load?' : 'Add this expense?'}
        message="Check the amounts. Saved records can be voided but never silently deleted."
        confirmLabel={isMeralco ? 'Add Meralco load' : 'Add expense'}
        loading={createExpense.isPending}
        onCancel={() => {
          if (!createExpense.isPending) setConfirming(null);
        }}
        onConfirm={save}
        testID="expense-confirm">
        {confirming ? (
          <View style={styles.summary}>
            <SummaryRow label="Category" value={CATEGORY_LABELS[confirming.category]} />
            <SummaryRow label="Amount" value={formatPHP(confirming.amount)} strong />
            <SummaryRow
              label="Paid by"
              value={
                confirming.payerMemberId === current.id
                  ? 'You'
                  : directory.nameOf(confirming.payerMemberId)
              }
            />
            <SummaryRow label="Paid on" value={formatDateTime(confirming.paidAt.toISOString())} />
            {splitExpenseEqually(
              confirming.amount,
              confirming.participantMemberIds,
              confirming.payerMemberId,
            ).map((share) => (
              <SummaryRow
                key={share.memberId}
                label={`${share.memberId === current.id ? 'Your' : `${directory.nameOf(share.memberId)}'s`} share`}
                value={formatPHP(share.amountCentavos)}
              />
            ))}
            {confirming.externalReference ? (
              <SummaryRow label="Reference" value={confirming.externalReference} />
            ) : null}
            {confirming.note ? <SummaryRow label="Note" value={confirming.note} /> : null}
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
  group: { gap: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  summary: { gap: spacing.xxs },
});
