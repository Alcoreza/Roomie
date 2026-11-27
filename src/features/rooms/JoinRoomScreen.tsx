import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { DemoBanner, describeError } from '@/components/feedback';
import { AppText, Button, Card, Icon, Screen, TextField } from '@/components/ui';
import {
  joinRoomSchema,
  normalizeJoinCode,
  type JoinRoomInput,
  type JoinRoomOutput,
} from '@/domain/schemas';
import { useSession } from '@/providers/SessionProvider';
import { useToast } from '@/providers/ToastProvider';
import { spacing, useColors } from '@/theme';

import { useInvitePreview, useJoinRoom } from './hooks';

export function JoinRoomScreen() {
  const colors = useColors();
  const preview = useInvitePreview();
  const join = useJoinRoom();
  const toast = useToast();
  const { selectRoom } = useSession();

  const { control, handleSubmit, getValues } = useForm<JoinRoomInput, unknown, JoinRoomOutput>({
    resolver: zodResolver(joinRoomSchema),
    defaultValues: { code: '' },
    mode: 'onSubmit',
  });

  const findRoom = handleSubmit(({ code }) => {
    if (preview.isPending) return;
    join.reset();
    preview.mutate(code);
  });

  const confirmJoin = () => {
    if (!preview.data || join.isPending) return;
    if (preview.data.alreadyMember) {
      selectRoom(preview.data.roomId);
      return;
    }
    join.mutate(normalizeJoinCode(getValues('code')), {
      onSuccess: (room) => toast.show(`You joined ${room.name}`),
    });
  };

  const room = preview.data;

  return (
    <Screen testID="join-room-screen">
      <AppText variant="body" tone="secondary">
        Ask the room owner for the 6-character code. You can find it in their Settings under Invite
        roommates.
      </AppText>
      <DemoBanner message="Demo codes: NARRA3 (Narra Hall · Room 304) and ACAC24 (Acacia Hall · Room 210)." />
      <Controller
        control={control}
        name="code"
        render={({ field, fieldState }) => (
          <TextField
            label="Join code"
            value={field.value}
            onChangeText={(text) => {
              field.onChange(text.toUpperCase());
              if (preview.data || preview.error) preview.reset();
            }}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            maxLength={9}
            placeholder="ABC234"
            returnKeyType="search"
            onSubmitEditing={() => void findRoom()}
            autoFocus
            testID="join-code"
          />
        )}
      />
      {preview.error ? (
        <AppText variant="footnote" tone="danger" accessibilityRole="alert">
          {describeError(preview.error).message}
        </AppText>
      ) : null}

      {room ? (
        <Card tone="primary" testID="join-preview">
          <View style={styles.preview}>
            <Icon name="room" size={28} color={colors.onPrimarySoft} />
            <View style={styles.previewText}>
              <AppText variant="headline">{room.roomName}</AppText>
              <AppText variant="subhead" tone="secondary">
                {`${room.activeMemberCount} ${room.activeMemberCount === 1 ? 'member' : 'members'}`}
                {room.alreadyMember ? ' · You are already a member' : ''}
              </AppText>
            </View>
          </View>
          <AppText variant="footnote" tone="secondary" style={styles.note}>
            Members of this room can see the expenses, payments and balances you add here.
          </AppText>
          {join.error ? (
            <AppText variant="footnote" tone="danger" accessibilityRole="alert">
              {describeError(join.error).message}
            </AppText>
          ) : null}
          <Button
            title={room.alreadyMember ? 'Open room' : `Join ${room.roomName}`}
            size="lg"
            onPress={confirmJoin}
            loading={join.isPending}
            style={styles.joinButton}
            testID="join-confirm"
          />
        </Card>
      ) : (
        <Button
          title="Find room"
          size="lg"
          variant="secondary"
          icon="key"
          onPress={findRoom}
          loading={preview.isPending}
          testID="join-find"
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  preview: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  previewText: { flex: 1, gap: 2 },
  note: { marginTop: spacing.sm },
  joinButton: { marginTop: spacing.md },
});
