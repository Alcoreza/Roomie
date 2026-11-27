import { useRouter } from 'expo-router';

import { ErrorState, LoadingSkeleton } from '@/components/feedback';
import { AppText, Avatar, Button, Card, ListRow, Screen, StatusPill } from '@/components/ui';
import { summarizeForMember } from '@/domain/calculateBalances';
import { formatPHP } from '@/domain/money';
import type { ID } from '@/domain/models';
import { canManageInvites } from '@/domain/permissions';
import { formatDate } from '@/utils/dates';

import { useRoomBalances } from '../balances/hooks';
import { useMemberDirectory } from './hooks';

export function MembersScreen({ roomId }: { roomId: ID }) {
  const router = useRouter();
  const { directory, isPending, error, refetch } = useMemberDirectory(roomId);
  const balances = useRoomBalances(roomId);

  if (isPending) {
    return (
      <Screen>
        <LoadingSkeleton lines={4} label="Loading members" />
      </Screen>
    );
  }
  if (error || !directory) {
    return (
      <Screen>
        <ErrorState error={error} onRetry={() => refetch()} />
      </Screen>
    );
  }

  return (
    <Screen testID="members-screen">
      <Card padded={false}>
        {directory.active.map((m, index) => {
          const s = balances.data ? summarizeForMember(balances.data, m.id) : null;
          const net = s ? s.owedCentavos - s.owesCentavos : null;
          const balanceText =
            net === null
              ? ''
              : net === 0
                ? 'Settled up'
                : net > 0
                  ? `Is owed ${formatPHP(net)} overall`
                  : `Owes ${formatPHP(-net)} overall`;
          return (
            <ListRow
              key={m.id}
              title={m.id === directory.current?.id ? `${m.displayName} (you)` : m.displayName}
              subtitle={[`Joined ${formatDate(m.joinedAt)}`, balanceText]
                .filter(Boolean)
                .join(' · ')}
              leading={<Avatar name={m.displayName} seed={m.id} />}
              trailing={
                m.role === 'owner' ? <StatusPill label="Owner" tone="primary" /> : undefined
              }
              divider={index > 0}
            />
          );
        })}
      </Card>
      <AppText variant="footnote" tone="muted">
        Removing members and leaving a room are coming next. When someone leaves, their past
        expenses and shares stay exactly as they were.
      </AppText>
      {canManageInvites(directory.current) ? (
        <Button title="Invite roommates" icon="invite" onPress={() => router.push('/invites')} />
      ) : null}
    </Screen>
  );
}
