import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DemoBanner, ErrorState, SkeletonBlock } from '@/components/feedback';
import { AppText, AvatarStack, Button, Screen, SectionHeader } from '@/components/ui';
import type { ID } from '@/domain/models';
import { spacing } from '@/theme';

import { ActivityList } from '../activity/ActivityList';
import { BalanceSummaryCard } from '../balances/BalanceSummaryCard';
import { AddMeralcoButton, LatestMeralcoCard } from '../expenses/LatestMeralcoCard';
import { useMemberDirectory, useRoom } from './hooks';

export function HomeScreen({ roomId }: { roomId: ID }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const room = useRoom(roomId);
  const { directory } = useMemberDirectory(roomId);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ['rooms', roomId] });
    setRefreshing(false);
  };

  return (
    <Screen edgeTop refreshing={refreshing} onRefresh={refresh} testID="home-screen">
      <View style={styles.header}>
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
          <AvatarStack people={directory.active.map((m) => ({ id: m.id, name: m.displayName }))} />
        ) : null}
      </View>

      <DemoBanner />

      <LatestMeralcoCard roomId={roomId} />
      <AddMeralcoButton />

      <SectionHeader
        title="Your balance"
        action={<Button title="See all" variant="ghost" onPress={() => router.push('/balances')} />}
      />
      <BalanceSummaryCard
        roomId={roomId}
        memberId={directory?.current?.id}
        onPress={() => router.push('/balances')}
      />

      <View style={styles.quickActions}>
        <Button
          title="Add expense"
          icon="add"
          variant="secondary"
          onPress={() => router.push('/expenses/new')}
          style={styles.flex}
        />
        <Button
          title="Record payment"
          icon="payment"
          variant="secondary"
          onPress={() => router.push('/settlements/new')}
          style={styles.flex}
        />
      </View>

      <SectionHeader
        title="Recent activity"
        action={<Button title="History" variant="ghost" onPress={() => router.push('/history')} />}
      />
      <ActivityList roomId={roomId} limit={5} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.sm, marginTop: spacing.xs },
  quickActions: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  flex: { flex: 1, minWidth: 150 },
});
