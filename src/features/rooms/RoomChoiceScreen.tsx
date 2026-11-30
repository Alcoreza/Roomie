import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Rumi } from '@/components/brand/rumi';
import { ErrorState, LoadingSkeleton } from '@/components/feedback';
import { AppText, Button, Card, Icon, ListRow, Screen, SectionHeader } from '@/components/ui';
import { useSession, useSignedInUser } from '@/providers/SessionProvider';
import { spacing, useColors } from '@/theme';

import { DeleteAccountDialog } from '../auth/DeleteAccountDialog';
import { useSignOut } from '../auth/hooks';
import { useMyRooms } from './hooks';

export function RoomChoiceScreen() {
  const router = useRouter();
  const colors = useColors();
  const user = useSignedInUser();
  const { selectRoom } = useSession();
  const rooms = useMyRooms();
  const signOut = useSignOut();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const firstName = user.displayName.split(' ')[0] ?? user.displayName;

  return (
    <Screen edgeTop testID="room-choice-screen">
      <View style={styles.header}>
        <Rumi state="waving" size={112} interactive />
        <AppText variant="display" accessibilityRole="header" align="center">
          {`Hi, ${firstName}`}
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
          <SectionHeader title="Your rooms" />
          <Card padded={false}>
            {rooms.data.map((room, index) => {
              const owner = room.ownerUserId === user.id;
              return (
                <ListRow
                  key={room.id}
                  title={room.name}
                  subtitle={owner ? 'Owner' : 'Member'}
                  leading={<Icon name="room" size={22} color={colors.primary} />}
                  divider={index > 0}
                  accessibilityLabel={`Open ${room.name}${owner ? ', you own this room' : ''}`}
                  onPress={() => selectRoom(room.id)}
                  testID={`room-${index}`}
                />
              );
            })}
          </Card>
        </View>
      ) : null}

      <View style={styles.actions}>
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
      <Button
        title="Delete account"
        variant="ghost"
        onPress={() => setConfirmDelete(true)}
        testID="room-choice-delete-account"
      />
      <DeleteAccountDialog visible={confirmDelete} onClose={() => setConfirmDelete(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', gap: spacing.xs, marginTop: spacing.lg },
  section: { gap: spacing.sm },
  actions: { gap: spacing.sm, marginTop: spacing.xs },
});
