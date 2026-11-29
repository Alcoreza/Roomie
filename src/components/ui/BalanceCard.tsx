import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatPHP } from '@/domain/money';
import { spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Avatar } from './Avatar';
import { Button } from './Button';
import { Card } from './Card';
import { Icon } from './Icon';
import { RemindButton, type RemindState } from './RemindButton';

export interface BalanceCardProps {
  debtor: { id: string; name: string };
  creditor: { id: string; name: string };
  amountCentavos: number;
  /** The signed-in member, used to phrase the card as "You owe" / "owes you". */
  currentMemberId: string;
  /** Only for balances you're part of: only the payer or the receiver records a payment. */
  onRecordPayment?: () => void;
  /** Shows or hides `details` (the breakdown of this balance). */
  onToggleDetails?: () => void;
  expanded?: boolean;
  details?: ReactNode;
  /** Shown only on balances owed to the current user. */
  onRemind?: () => void;
  remindState?: RemindState;
  testID?: string;
}

/**
 * One pairwise balance. Wording and an explicit label carry the direction, not just colour.
 * The summary row and the "Record payment" button are separate controls so screen readers can
 * reach both.
 */
export function BalanceCard({
  debtor,
  creditor,
  amountCentavos,
  currentMemberId,
  onRecordPayment,
  onToggleDetails,
  expanded = false,
  details,
  onRemind,
  remindState = 'idle',
  testID,
}: BalanceCardProps) {
  const colors = useColors();
  const youOwe = debtor.id === currentMemberId;
  const owedToYou = creditor.id === currentMemberId;
  const sentence = youOwe
    ? `You owe ${creditor.name}`
    : owedToYou
      ? `${debtor.name} owes you`
      : `${debtor.name} owes ${creditor.name}`;
  const tone = youOwe ? 'negative' : owedToYou ? 'positive' : 'default';
  const amount = formatPHP(amountCentavos);

  const summary = (
    <View style={styles.row}>
      <Avatar name={youOwe ? creditor.name : debtor.name} seed={youOwe ? creditor.id : debtor.id} />
      <View style={styles.text}>
        <AppText variant="body">{sentence}</AppText>
      </View>
      <AppText variant="headline" numeric tone={tone === 'default' ? 'default' : tone}>
        {amount}
      </AppText>
      {onToggleDetails ? (
        <Icon
          name="chevronRight"
          size={16}
          color={colors.textMuted}
          style={expanded ? styles.chevronOpen : styles.chevronClosed}
        />
      ) : null}
    </View>
  );

  return (
    <Card testID={testID}>
      {onToggleDetails ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${sentence} ${amount}`}
          accessibilityHint={expanded ? 'Hides the breakdown' : 'Shows what makes up this balance'}
          accessibilityState={{ expanded }}
          onPress={onToggleDetails}
          style={({ pressed }) => (pressed ? styles.pressed : null)}
          testID={testID ? `${testID}-toggle` : undefined}>
          {summary}
        </Pressable>
      ) : (
        <View accessible accessibilityLabel={`${sentence} ${amount}`}>
          {summary}
        </View>
      )}
      {expanded && details ? details : null}
      {onRecordPayment || (owedToYou && onRemind) ? (
        <View style={styles.actions}>
          {onRecordPayment ? (
            // Compact tonal pill, the same size as Remind: the amount stays the loudest thing on
            // the card, and the action is still a clear 48dp target.
            <Button
              title="Record payment"
              icon="payment"
              variant="tonal"
              size="sm"
              onPress={onRecordPayment}
              style={styles.action}
              testID={testID ? `${testID}-record` : undefined}
            />
          ) : (
            <View />
          )}
          {owedToYou && onRemind ? (
            <RemindButton
              state={remindState}
              onPress={onRemind}
              accessibilityLabel={`Remind ${debtor.name} about ${amount}`}
              testID={testID ? `${testID}-remind` : undefined}
            />
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  text: { flex: 1, gap: spacing.xxs },
  actions: {
    marginTop: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  action: { alignSelf: 'flex-start' },
  pressed: { opacity: 0.7 },
  chevronClosed: { transform: [{ rotate: '90deg' }] },
  chevronOpen: { transform: [{ rotate: '-90deg' }] },
});
