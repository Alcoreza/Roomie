import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatPHP } from '@/domain/money';
import { spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Avatar } from './Avatar';
import { Button } from './Button';
import { Card } from './Card';
import { Icon } from './Icon';
import { StatusPill } from './StatusPill';

export interface BalanceCardProps {
  debtor: { id: string; name: string };
  creditor: { id: string; name: string };
  amountCentavos: number;
  /** The signed-in member, used to phrase the card as "You owe" / "owes you". */
  currentMemberId: string;
  onRecordPayment?: () => void;
  /** Shows or hides `details` (the breakdown of this balance). */
  onToggleDetails?: () => void;
  expanded?: boolean;
  details?: ReactNode;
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
        {youOwe || owedToYou ? (
          <StatusPill
            label={youOwe ? 'You owe' : 'Owed to you'}
            tone={youOwe ? 'negative' : 'positive'}
          />
        ) : null}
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
      {onRecordPayment ? (
        <Button
          title="Record payment"
          icon="payment"
          variant="secondary"
          onPress={onRecordPayment}
          style={styles.action}
          testID={testID ? `${testID}-record` : undefined}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  text: { flex: 1, gap: spacing.xxs },
  action: { marginTop: spacing.sm },
  pressed: { opacity: 0.7 },
  chevronClosed: { transform: [{ rotate: '90deg' }] },
  chevronOpen: { transform: [{ rotate: '-90deg' }] },
});
