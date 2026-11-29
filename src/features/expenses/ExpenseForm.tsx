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
  ChoiceCards,
  Chip,
  type Choice,
  ConfirmDialog,
  DateTimeField,
  MemberPicker,
  MoneyField,
  Screen,
  SummaryRow,
  TextField,
} from '@/components/ui';
import { BILLING_LABELS, CATEGORY_LABELS, expenseTitle } from '@/domain/labels';
import {
  EXPENSE_CATEGORIES,
  type ExpenseCategory,
  type ID,
  type MeralcoBilling,
  type SplitMode,
} from '@/domain/models';
import { formatPHP, parsePesoInput } from '@/domain/money';
import {
  expenseFormSchema,
  LIMITS,
  type ExpenseFormInput,
  type ExpenseFormOutput,
} from '@/domain/schemas';
import { buildShares, splitExpenseEqually } from '@/domain/splitExpense';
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

const BILLING_CHOICES: Choice<MeralcoBilling>[] = [
  {
    value: 'prepaid',
    title: 'Prepaid',
    description: 'Load top-up bought in advance.',
    icon: 'bolt',
  },
  {
    value: 'postpaid',
    title: 'Postpaid',
    description: 'Monthly bill paid after use.',
    icon: 'calendar',
  },
];

const SHARING_CHOICES: Choice<SplitMode>[] = [
  {
    value: 'equal',
    title: 'Split it',
    description: 'Share equally with the roommates you pick.',
    icon: 'members',
  },
  {
    value: 'none',
    title: 'No split',
    description: "The payer's turn in the load schedule. Nobody owes anything.",
    icon: 'refresh',
  },
];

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
      meralcoBilling: fixedCategory === 'meralco' ? 'prepaid' : undefined,
      splitMode: 'equal',
      amount: '',
      payerMemberId: current.id,
      paidAt: new Date(),
      participantMemberIds: directory.active.map((m) => m.id),
      description: '',
      note: '',
      externalReference: '',
    },
  });

  const [amountText, payerId, participantIds, category, billing, splitMode] = useWatch({
    control,
    name: [
      'amount',
      'payerMemberId',
      'participantMemberIds',
      'category',
      'meralcoBilling',
      'splitMode',
    ],
  });

  const noSplit = splitMode === 'none';

  const preview = useMemo(() => {
    const total = parsePesoInput(amountText);
    if (total === null || total <= 0) return { shares: null, total: null, hint: undefined };
    if (noSplit) return { shares: null, total, hint: undefined };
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
  }, [amountText, participantIds, payerId, noSplit]);

  const members = directory.active.map((m) => ({
    id: m.id,
    displayName: m.displayName,
    detail: m.id === current.id ? 'You' : undefined,
  }));

  const isMeralco = (fixedCategory ?? category) === 'meralco';
  const isPostpaid = isMeralco && billing === 'postpaid';
  const thing = isMeralco ? (isPostpaid ? 'Meralco bill' : 'Meralco load') : 'expense';
  const payerLabel = payerId === current.id ? 'You' : directory.nameOf(payerId);

  const openConfirm = handleSubmit((values) => setConfirming(values));

  const save = () => {
    if (!confirming || createExpense.isPending || inFlight.current) return;
    inFlight.current = true;
    createExpense.mutate(
      {
        roomId,
        category: confirming.category,
        meralcoBilling: confirming.meralcoBilling,
        splitMode: confirming.splitMode,
        amountCentavos: confirming.amount,
        payerMemberId: confirming.payerMemberId,
        paidAt: confirming.paidAt.toISOString(),
        participantMemberIds: confirming.participantMemberIds,
        description: confirming.description,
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
              ? `Meralco ${expense.meralcoBilling === 'postpaid' ? 'bill' : 'load'} of ${formatPHP(expense.amountCentavos)} added`
              : `${expenseTitle(expense)} expense added`,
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
          title={`Review ${thing}`}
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
            </View>
          )}
        />
      )}

      {category === 'other' && !fixedCategory ? (
        <Controller
          control={control}
          name="description"
          render={({ field, fieldState }) => (
            <TextField
              label="What was it for?"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
              maxLength={LIMITS.descriptionMax}
              placeholder="Dish soap, gas refill"
              autoCapitalize="sentences"
              returnKeyType="next"
              testID="expense-description"
            />
          )}
        />
      ) : null}

      {isMeralco ? (
        <Controller
          control={control}
          name="meralcoBilling"
          render={({ field, fieldState }) => (
            <ChoiceCards
              label="Meralco type"
              value={field.value}
              options={BILLING_CHOICES}
              onChange={(value) => {
                field.onChange(value);
                // Postpaid bills are always shared.
                if (value === 'postpaid') setValue('splitMode', 'equal');
              }}
              error={fieldState.error?.message}
              testID="meralco-billing"
            />
          )}
        />
      ) : null}

      <Controller
        control={control}
        name="amount"
        render={({ field, fieldState }) => (
          <MoneyField
            label={isMeralco ? (isPostpaid ? 'Bill amount' : 'Load amount') : 'Amount'}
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

      {isMeralco && !isPostpaid ? (
        <Controller
          control={control}
          name="splitMode"
          render={({ field, fieldState }) => (
            <ChoiceCards
              label="How is this load shared?"
              value={field.value}
              options={SHARING_CHOICES}
              onChange={field.onChange}
              error={fieldState.error?.message}
              testID="split-mode"
            />
          )}
        />
      ) : null}

      {noSplit ? (
        <Card tone="muted" testID="split-preview">
          <AppText variant="headline" accessibilityRole="header">
            No split
          </AppText>
          <AppText variant="subhead" tone="secondary" testID="split-preview-explain">
            {`${payerLabel} ${payerLabel === 'You' ? 'cover' : 'covers'} the full ${
              preview.total !== null ? formatPHP(preview.total) : 'amount'
            } as ${payerLabel === 'You' ? 'your' : 'their'} turn. Nobody owes anything for this load, and it still shows in the history.`}
          </AppText>
        </Card>
      ) : (
        <>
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
        </>
      )}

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
        title={`Add this ${thing}?`}
        message="Check the amounts. Saved records can be voided but never silently deleted."
        confirmLabel={`Add ${thing}`}
        loading={createExpense.isPending}
        onCancel={() => {
          if (!createExpense.isPending) setConfirming(null);
        }}
        onConfirm={save}
        testID="expense-confirm">
        {confirming ? (
          <View style={styles.summary}>
            <SummaryRow label="Category" value={CATEGORY_LABELS[confirming.category]} />
            {confirming.description ? (
              <SummaryRow label="For" value={confirming.description} />
            ) : null}
            {confirming.meralcoBilling ? (
              <SummaryRow label="Type" value={BILLING_LABELS[confirming.meralcoBilling]} />
            ) : null}
            <SummaryRow
              label="Sharing"
              value={confirming.splitMode === 'none' ? "No split (payer's turn)" : 'Split equally'}
            />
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
            {buildShares(
              confirming.amount,
              confirming.splitMode,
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
