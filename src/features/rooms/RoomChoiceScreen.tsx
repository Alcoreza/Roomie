import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Mascot } from '@/components/brand/Mascot';
import { ErrorState, LoadingSkeleton } from '@/components/feedback';
import { AppText, Button, Card, Icon, ListRow, Screen } from '@/components/ui';
import { useSession, useSignedInUser } from '@/providers/SessionProvider';
import { spacing, useColors } from '@/theme';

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
    <Screen edgeTop testID="room-choice-screen">
      <View style={styles.header}>
        <Mascot mood="wave" size={110} />
        <AppText variant="display" accessibilityRole="header">
          {`Hi, ${firstName}`}
        </AppText>
        <AppText variant="body" tone="secondary">
          Open your room, start a new one, or join your roommates with their code.
        </AppText>
      </View>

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
        <View style={styles.section}>
          <AppText variant="headline" accessibilityRole="header">
            Your rooms
          </AppText>
          <Card padded={false}>
            {rooms.data.map((room, index) => (
              <ListRow
                key={room.id}
                title={room.name}
                subtitle={room.ownerUserId === user.id ? 'You own this room' : 'Member'}
                divider={index > 0}
                leading={<Icon name="room" size={22} color={colors.primary} />}
                accessibilityLabel={`Open ${room.name}`}
                onPress={() => selectRoom(room.id)}
                testID={`room-${index}`}
              />
            ))}
          </Card>
        </View>
      ) : null}

      <View style={styles.section}>
        <Button
          title="Create a room"
          icon="add"
          size="lg"
          onPress={() => router.push('/create-room')}
          testID="create-room-button"
        />
        <Button
          title="Join with a code"
          icon="key"
          variant="secondary"
          size="lg"
          onPress={() => router.push('/join-room')}
          testID="join-room-button"
        />
      </View>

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
  header: { gap: spacing.xs, marginTop: spacing.lg },
  section: { gap: spacing.sm },
});
