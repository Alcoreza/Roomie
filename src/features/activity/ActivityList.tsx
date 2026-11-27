import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback';
import { AppText, Avatar, Card, ListRow } from '@/components/ui';
import { ACTIVITY_VERBS, CATEGORY_LABELS } from '@/domain/labels';
import { formatPHP } from '@/domain/money';
import type { ActivityEvent, ID } from '@/domain/models';
import { formatRelative } from '@/utils/dates';
import { spacing } from '@/theme';

import { useMemberDirectory, type MemberDirectory } from '../rooms/hooks';
import { useActivity } from './hooks';

export function describeActivity(event: ActivityEvent, directory: MemberDirectory | null): string {
  const actor = directory
    ? event.actorMemberId === directory.current?.id
      ? 'You'
      : directory.nameOf(event.actorMemberId)
    : 'Someone';
  const verb = ACTIVITY_VERBS[event.type];
  const { amountCentavos, category, counterpartMemberId } = event.metadata;
  switch (event.type) {
    case 'expense_created':
    case 'expense_voided':
      return `${actor} ${verb} ${category ? CATEGORY_LABELS[category] : 'an expense'}${
        amountCentavos !== undefined ? ` · ${formatPHP(amountCentavos)}` : ''
      }`;
    case 'settlement_recorded':
    case 'settlement_voided': {
      const to = counterpartMemberId && directory ? directory.shortNameOf(counterpartMemberId) : '';
      return `${actor} ${verb}${to ? ` to ${to === 'You' ? 'you' : to}` : ''}${
        amountCentavos !== undefined ? ` · ${formatPHP(amountCentavos)}` : ''
      }`;
    }
    default:
      return `${actor} ${verb}`;
  }
}

export function ActivityList({ roomId, limit = 5 }: { roomId: ID; limit?: number }) {
  const router = useRouter();
  const activity = useActivity(roomId, limit);
  const { directory } = useMemberDirectory(roomId);

  if (activity.isPending) return <LoadingSkeleton lines={3} label="Loading recent activity" />;
  if (activity.isError) {
    return (
      <Card>
        <ErrorState error={activity.error} onRetry={() => activity.refetch()} compact />
      </Card>
    );
  }
  if (activity.data.length === 0) {
    return (
      <Card>
        <EmptyState icon="history" title="Nothing has happened yet" compact />
      </Card>
    );
  }

  return (
    <Card padded={false} testID="activity-list">
      {activity.data.map((event, index) => {
        const isExpense = event.type === 'expense_created' || event.type === 'expense_voided';
        const text = describeActivity(event, directory);
        return (
          <ListRow
            key={event.id}
            title={text}
            subtitle={formatRelative(event.createdAt)}
            divider={index > 0}
            leading={
              <View style={styles.avatar}>
                <Avatar
                  name={directory?.nameOf(event.actorMemberId) ?? '?'}
                  seed={event.actorMemberId}
                  size={32}
                />
              </View>
            }
            onPress={isExpense ? () => router.push(`/expenses/${event.entityId}`) : undefined}
            accessibilityLabel={`${text}, ${formatRelative(event.createdAt)}`}
          />
        );
      })}
    </Card>
  );
}

export function ActivityHeaderNote() {
  return (
    <AppText variant="footnote" tone="muted">
      Every change is recorded with who made it and when.
    </AppText>
  );
}

const styles = StyleSheet.create({
  avatar: { marginRight: spacing.xxs },
});
