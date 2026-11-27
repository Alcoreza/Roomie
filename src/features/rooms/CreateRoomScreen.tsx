import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';

import { describeError } from '@/components/feedback';
import { AppText, Button, Screen, TextField } from '@/components/ui';
import {
  createRoomSchema,
  LIMITS,
  type CreateRoomInput,
  type CreateRoomOutput,
} from '@/domain/schemas';
import { useToast } from '@/providers/ToastProvider';

import { useCreateRoom } from './hooks';

export function CreateRoomScreen() {
  const createRoom = useCreateRoom();
  const toast = useToast();
  const { control, handleSubmit } = useForm<CreateRoomInput, unknown, CreateRoomOutput>({
    resolver: zodResolver(createRoomSchema),
    defaultValues: { name: '' },
    mode: 'onTouched',
  });

  const submit = handleSubmit(({ name }) => {
    if (createRoom.isPending) return;
    createRoom.mutate(name, { onSuccess: (room) => toast.show(`${room.name} is ready`) });
  });

  return (
    <Screen
      testID="create-room-screen"
      footer={
        <Button
          title="Create room"
          size="lg"
          onPress={submit}
          loading={createRoom.isPending}
          testID="create-room-submit"
        />
      }>
      <AppText variant="body" tone="secondary">
        You will be the room owner. We will make a join code you can share with your roommates.
      </AppText>
      <Controller
        control={control}
        name="name"
        render={({ field, fieldState }) => (
          <TextField
            label="Room name"
            helper="For example: Narra Hall · Room 304"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            maxLength={LIMITS.roomNameMax}
            autoCapitalize="words"
            returnKeyType="done"
            onSubmitEditing={() => void submit()}
            autoFocus
            testID="room-name"
          />
        )}
      />
      {createRoom.error ? (
        <AppText variant="footnote" tone="danger" accessibilityRole="alert">
          {describeError(createRoom.error).message}
        </AppText>
      ) : null}
    </Screen>
  );
}
