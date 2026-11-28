import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Rumi } from '@/components/brand/rumi';
import { ErrorState, LoadingSkeleton } from '@/components/feedback';
import {
  ActionTile,
  AppText,
  Appear,
  Button,
  Card,
  HeroCard,
  Icon,
  Screen,
  SectionHeader,
} from '@/components/ui';
import { useSession, useSignedInUser } from '@/providers/SessionProvider';
import { fonts, radius, spacing, useColors } from '@/theme';

import { useSignOut } from '../auth/hooks';
import { useMyRooms } from './hooks';

export function RoomChoiceScreen() {
  const router = useRouter();
  const colors = useColors();
  const user = useSignedInUser();
  const { selectRoom } = useSession();
  const rooms = useMyRooms();
  const signOut = useSignOut();
  const firstName = user.displayName.split(' ')[0] ?? user.displayName;

  return (
    <Screen edgeTop backdrop testID="room-choice-screen">
      <Appear index={0} style={styles.header}>
        <Rumi state="waving" size={132} interactive />
        <AppText variant="display" accessibilityRole="header" align="center">
          {`Hi, ${firstName}`}
        </AppText>
        <AppText variant="body" tone="secondary" align="center" style={styles.lead}>
          Open your room, start a new one, or join your roommates with their code.
        </AppText>
      </Appear>

      {rooms.isPending ? (
        <LoadingSkeleton lines={2} label="Loading your rooms" />
      ) : rooms.isError ? (
        <ErrorState
          error={rooms.error}
          onRetry={() => rooms.refetch()}
          retrying={rooms.isRefetching}
          compact
        />
      ) : rooms.data.length > 0 ? (
        <Appear index={1} style={styles.section}>
          <SectionHeader title="Your rooms" />
          {rooms.data.map((room, index) => {
            const owner = room.ownerUserId === user.id;
            return (
              <HeroCard
                key={room.id}
                onPress={() => selectRoom(room.id)}
                accessibilityLabel={`Open ${room.name}${owner ? ', you own this room' : ''}`}
                testID={`room-${index}`}>
                <View style={styles.roomTop}>
                  <Icon name="room" size={26} color={colors.onHero} />
                  <View style={[styles.rolePill, { backgroundColor: colors.heroChip }]}>
                    <AppText variant="caption" style={{ color: colors.onHero }}>
                      {owner ? 'Owner' : 'Member'}
                    </AppText>
                  </View>
                </View>
                <AppText variant="title2" style={[styles.roomName, { color: colors.onHero }]}>
                  {room.name}
                </AppText>
                <View style={styles.openRow}>
                  <AppText variant="subhead" style={[styles.openText, { color: colors.onHero }]}>
                    Open room
                  </AppText>
                  <Icon name="chevronRight" size={16} color={colors.onHero} />
                </View>
              </HeroCard>
            );
          })}
        </Appear>
      ) : (
        <Appear index={1}>
          <Card>
            <AppText variant="subhead" tone="secondary" align="center">
              You are not in a room yet. Create one for your dorm, or join your roommates.
            </AppText>
          </Card>
        </Appear>
      )}

      <Appear index={2} style={styles.section}>
        <SectionHeader title="Start something new" />
        <View style={styles.tiles}>
          <ActionTile
            label="Create a room"
            icon="add"
            tint={colors.category.water}
            onPress={() => router.push('/create-room')}
            testID="create-room-button"
          />
          <ActionTile
            label="Join with a code"
            icon="key"
            tint={colors.category.internet}
            onPress={() => router.push('/join-room')}
            testID="join-room-button"
          />
        </View>
      </Appear>

      <Button
        title="Sign out"
        variant="ghost"
        onPress={() => signOut.mutate()}
        loading={signOut.isPending}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', gap: spacing.xs, marginTop: spacing.sm },
  lead: { maxWidth: 340 },
  section: { gap: spacing.sm },
  roomTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rolePill: { paddingHorizontal: spacing.xs, paddingVertical: 3, borderRadius: radius.full },
  roomName: { marginTop: spacing.sm },
  openRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: spacing.xs },
  openText: { fontFamily: fonts.bodyBold },
  tiles: { flexDirection: 'row', gap: spacing.sm },
});
