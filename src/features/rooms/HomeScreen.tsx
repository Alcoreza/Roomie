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
import { spacing, useColors } from '@/theme';

import { ActivityList } from '../activity/ActivityList';
import { BalanceSummaryCard } from '../balances/BalanceSummaryCard';
import { useMonthSummary } from '../expenses/hooks';
import { AddMeralcoButton, LatestMeralcoCard } from '../expenses/LatestMeralcoCard';
import { useMemberDirectory, useRoom } from './hooks';

export function HomeScreen({ roomId }: { roomId: ID }) {
  const router = useRouter();
  const colors = useColors();
  const queryClient = useQueryClient();
  const room = useRoom(roomId);
  const { directory } = useMemberDirectory(roomId);
  const month = useMonthSummary(roomId, directory?.current?.id);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ['rooms', roomId] });
    setRefreshing(false);
  };

  const stats = [
    { label: 'Room total', value: month.summary?.totalCentavos },
    { label: 'Meralco', value: month.summary?.meralcoCentavos },
    { label: 'Your share', value: month.summary?.myShareCentavos },
  ];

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

      <LatestMeralcoCard roomId={roomId} />
      <AddMeralcoButton />

      <SectionHeader title="This month" />
      <Card padded={false} testID="month-summary">
        <View style={styles.statRow}>
          {stats.map((stat, index) => (
            <View
              key={stat.label}
              style={[
                styles.stat,
                index > 0
                  ? { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.separator }
                  : null,
              ]}
              accessible
              accessibilityLabel={
                stat.value === undefined
                  ? `${stat.label}: loading`
                  : `${stat.label}: ${formatPHP(stat.value)}`
              }>
              <AppText variant="caption" tone="secondary" numberOfLines={1}>
                {stat.label}
              </AppText>
              {stat.value === undefined ? (
                <SkeletonBlock width="80%" height={20} />
              ) : (
                <AppText variant="headline" numeric numberOfLines={1} adjustsFontSizeToFit>
                  {formatPHP(stat.value)}
                </AppText>
              )}
            </View>
          ))}
        </View>
      </Card>

      <SectionHeader
        title="Your balance"
        action={<Button title="See all" variant="ghost" onPress={() => router.push('/balances')} />}
      />
      <BalanceSummaryCard
        roomId={roomId}
        memberId={directory?.current?.id}
        onPress={() => router.push('/balances')}
      />

      <Card padded={false}>
        <ListRow
          title="Add expense"
          leading={<Icon name="add" size={20} color={colors.primary} />}
          onPress={() => router.push('/expenses/new')}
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
        action={<Button title="History" variant="ghost" onPress={() => router.push('/history')} />}
      />
      <ActivityList roomId={roomId} limit={5} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  flex: { flex: 1, gap: spacing.xs },
  members: { flexDirection: 'row' },
  statRow: { flexDirection: 'row' },
  stat: { flex: 1, paddingVertical: spacing.sm + 2, paddingHorizontal: spacing.sm, gap: 4 },
});
