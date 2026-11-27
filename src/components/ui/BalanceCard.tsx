import { StyleSheet, View } from 'react-native';

import { formatPHP } from '@/domain/money';
import { spacing } from '@/theme';

import { AppText } from './AppText';
import { Avatar } from './Avatar';
import { Button } from './Button';
import { Card } from './Card';
import { StatusPill } from './StatusPill';

export interface BalanceCardProps {
  debtor: { id: string; name: string };
  creditor: { id: string; name: string };
  amountCentavos: number;
  /** The signed-in member, used to phrase the card as "You owe" / "owes you". */
  currentMemberId: string;
  onRecordPayment?: () => void;
  onPress?: () => void;
  testID?: string;
}

/** One pairwise balance. Wording and an explicit label carry the direction, not just colour. */
export function BalanceCard({
  debtor,
  creditor,
  amountCentavos,
  currentMemberId,
  onRecordPayment,
  onPress,
  testID,
}: BalanceCardProps) {
  const youOwe = debtor.id === currentMemberId;
  const owedToYou = creditor.id === currentMemberId;
  const sentence = youOwe
    ? `You owe ${creditor.name}`
    : owedToYou
      ? `${debtor.name} owes you`
      : `${debtor.name} owes ${creditor.name}`;
  const tone = youOwe ? 'negative' : owedToYou ? 'positive' : 'default';
  const amount = formatPHP(amountCentavos);

  return (
    <Card
      testID={testID}
      onPress={onPress}
      accessibilityLabel={`${sentence} ${amount}`}
      accessibilityHint={onPress ? 'Shows what makes up this balance' : undefined}>
      <View style={styles.row}>
        <Avatar
          name={youOwe ? creditor.name : debtor.name}
          seed={youOwe ? creditor.id : debtor.id}
        />
        <View style={styles.text}>
          <AppText variant="body">{sentence}</AppText>
          {youOwe || owedToYou ? (
            <StatusPill
              label={youOwe ? 'You owe' : 'Owed to you'}
              tone={youOwe ? 'negative' : 'positive'}
            />
          ) : null}
        </View>
        <AppText
          variant="headline"
          numeric
          tone={tone === 'default' ? 'default' : tone}
          accessibilityElementsHidden>
          {amount}
        </AppText>
      </View>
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
});
