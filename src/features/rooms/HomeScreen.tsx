import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Rumi } from '@/components/brand/rumi';
import { ErrorState, SkeletonBlock } from '@/components/feedback';
import {
  AppText,
  AvatarStack,
  Button,
  Card,
  Icon,
  ListRow,
  Screen,
  SectionHeader,
} from '@/components/ui';
import { formatPHP } from '@/domain/money';
import type { ID } from '@/domain/models';
import { formatRelative } from '@/utils/dates';
import { spacing, useColors } from '@/theme';

import { ActivityList } from '../activity/ActivityList';
import { useLatestMeralco } from '../expenses/hooks';
import { useMemberDirectory, useRoom } from './hooks';
import { RoomOverviewCard } from './RoomOverviewCard';

export function HomeScreen({ roomId }: { roomId: ID }) {
  const router = useRouter();
  const colors = useColors();
  const queryClient = useQueryClient();
  const room = useRoom(roomId);
  const { directory } = useMemberDirectory(roomId);
  const latestMeralco = useLatestMeralco(roomId);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ['rooms', roomId] });
    setRefreshing(false);
  };

  const latest = latestMeralco.data;
  const meralcoSubtitle = latestMeralco.isPending
    ? undefined
    : latest
      ? `Last ${latest.meralcoBilling === 'postpaid' ? 'bill' : 'load'} ${formatPHP(latest.amountCentavos)} by ${
          latest.payerMemberId === directory?.current?.id
            ? 'you'
            : (directory?.nameOf(latest.payerMemberId) ?? 'someone')
        }, ${formatRelative(latest.paidAt).toLowerCase()}`
      : 'Track loads and bills';

  return (
    <Screen edgeTop refreshing={refreshing} onRefresh={refresh} testID="home-screen">
      <View style={styles.header}>
        <View style={styles.flex}>
          {room.isPending ? (
            <SkeletonBlock width="70%" height={30} />
          ) : room.isError ? (
            <ErrorState error={room.error} onRetry={() => room.refetch()} compact />
          ) : (
            <AppText variant="title" accessibilityRole="header" numberOfLines={2}>
              {room.data.name}
            </AppText>
          )}
          {directory ? (
            <View style={styles.members}>
              <AvatarStack
                people={directory.active.map((m) => ({ id: m.id, name: m.displayName }))}
                size={28}
              />
            </View>
          ) : null}
        </View>
        <Rumi size={72} interactive />
      </View>

      <RoomOverviewCard roomId={roomId} directory={directory} />

      <Card padded={false}>
        <ListRow
          title="Meralco"
          subtitle={meralcoSubtitle}
          leading={<Icon name="bolt" size={20} color={colors.primary} />}
          onPress={() => router.push('/meralco')}
          testID="home-meralco"
        />
        <ListRow
          title="Add expense"
          leading={<Icon name="add" size={20} color={colors.primary} />}
          onPress={() => router.push('/expenses/new')}
          divider
        />
        <ListRow
          title="Record payment"
          leading={<Icon name="payment" size={20} color={colors.primary} />}
          onPress={() => router.push('/settlements/new')}
          divider
        />
        <ListRow
          title="Invite roommates"
          leading={<Icon name="invite" size={20} color={colors.primary} />}
          onPress={() => router.push('/invites')}
          divider
        />
      </Card>

      <SectionHeader
        title="Recent activity"
        action={<Button title="See all" variant="ghost" onPress={() => router.push('/activity')} />}
      />
      <ActivityList roomId={roomId} limit={5} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  flex: { flex: 1, gap: spacing.xs },
  members: { flexDirection: 'row' },
});
