import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Rumi } from '@/components/brand/rumi';
import { DemoBanner, ErrorState, SkeletonBlock } from '@/components/feedback';
import {
  ActionTile,
  AppText,
  Appear,
  AvatarStack,
  Button,
  Icon,
  Screen,
  SectionHeader,
  StatCard,
} from '@/components/ui';
import { formatPHP } from '@/domain/money';
import type { ID } from '@/domain/models';
import { useSignedInUser } from '@/providers/SessionProvider';
import { spacing, useColors } from '@/theme';

import { ActivityList } from '../activity/ActivityList';
import { BalanceSummaryCard } from '../balances/BalanceSummaryCard';
import { useMonthSummary } from '../expenses/hooks';
import { AddMeralcoButton, LatestMeralcoCard } from '../expenses/LatestMeralcoCard';
import { useMemberDirectory, useRoom } from './hooks';

function greeting(date: Date): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function HomeScreen({ roomId }: { roomId: ID }) {
  const router = useRouter();
  const colors = useColors();
  const queryClient = useQueryClient();
  const user = useSignedInUser();
  const room = useRoom(roomId);
  const { directory } = useMemberDirectory(roomId);
  const [refreshing, setRefreshing] = useState(false);
  const [now] = useState(() => new Date());
  const firstName = user.displayName.split(' ')[0] ?? user.displayName;
  const month = useMonthSummary(roomId, directory?.current?.id);

  const refresh = async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ['rooms', roomId] });
    setRefreshing(false);
  };

  return (
    <Screen edgeTop backdrop refreshing={refreshing} onRefresh={refresh} testID="home-screen">
      <Appear index={0} style={styles.header}>
        <View style={styles.headerTop}>
          <View style={[styles.headerText, styles.flex]}>
            <AppText variant="subhead" tone="secondary">
              {`${greeting(now)}, ${firstName}`}
            </AppText>
            {room.isPending ? (
              <SkeletonBlock width="70%" height={30} />
            ) : room.isError ? (
              <ErrorState error={room.error} onRetry={() => room.refetch()} compact />
            ) : (
              <View style={styles.roomRow}>
                <Icon name="room" size={22} color={colors.primary} />
                <AppText
                  variant="title"
                  accessibilityRole="header"
                  numberOfLines={2}
                  style={styles.flex}>
                  {room.data.name}
                </AppText>
              </View>
            )}
          </View>
          <Rumi size={76} interactive />
        </View>
        {directory ? (
          <AvatarStack people={directory.active.map((m) => ({ id: m.id, name: m.displayName }))} />
        ) : null}
      </Appear>

      <Appear index={1}>
        <LatestMeralcoCard roomId={roomId} />
      </Appear>
      <Appear index={2}>
        <AddMeralcoButton />
      </Appear>

      <Appear index={3} style={styles.section}>
        <SectionHeader title="This month" />
        <View style={styles.statGrid}>
          <StatCard
            label="Room spending"
            value={month.summary ? formatPHP(month.summary.totalCentavos) : undefined}
            caption={
              month.summary
                ? `${month.summary.expenseCount} ${month.summary.expenseCount === 1 ? 'expense' : 'expenses'}`
                : undefined
            }
            icon="history"
            accent={colors.primary}
            style={styles.statWide}
            testID="stat-total"
          />
          <StatCard
            label="Meralco"
            value={month.summary ? formatPHP(month.summary.meralcoCentavos) : undefined}
            caption="Loads and bills"
            icon="bolt"
            accent={colors.category.meralco.fg}
            testID="stat-meralco"
          />
          <StatCard
            label="Your share"
            value={month.summary ? formatPHP(month.summary.myShareCentavos) : undefined}
            caption="Of this month"
            icon="members"
            accent={colors.accent}
            testID="stat-share"
          />
        </View>
      </Appear>

      <Appear index={4} style={styles.section}>
        <SectionHeader
          title="Your balance"
          action={
            <Button title="See all" variant="ghost" onPress={() => router.push('/balances')} />
          }
        />
        <BalanceSummaryCard
          roomId={roomId}
          memberId={directory?.current?.id}
          onPress={() => router.push('/balances')}
        />
      </Appear>

      <Appear index={5} style={styles.section}>
        <SectionHeader title="Quick actions" />
        <View style={styles.tiles}>
          <ActionTile
            label="Add expense"
            icon="add"
            tint={colors.category.groceries}
            onPress={() => router.push('/expenses/new')}
          />
          <ActionTile
            label="Record payment"
            icon="payment"
            tint={colors.category.water}
            onPress={() => router.push('/settlements/new')}
          />
          <ActionTile
            label="Invite"
            icon="invite"
            tint={colors.category.internet}
            onPress={() => router.push('/invites')}
          />
        </View>
      </Appear>

      <Appear index={6} style={styles.section}>
        <SectionHeader
          title="Recent activity"
          action={
            <Button title="History" variant="ghost" onPress={() => router.push('/history')} />
          }
        />
        <ActivityList roomId={roomId} limit={5} />
      </Appear>

      <DemoBanner />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.sm, marginTop: spacing.xs },
  headerTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  headerText: { gap: spacing.xxs },
  roomRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  flex: { flex: 1 },
  section: { gap: spacing.sm },
  tiles: { flexDirection: 'row', gap: spacing.sm },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  statWide: { flexBasis: '100%' },
});
