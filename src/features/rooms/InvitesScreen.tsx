import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';

import { ErrorState, LoadingSkeleton, describeError } from '@/components/feedback';
import { AppText, Button, Card, ConfirmDialog, Screen } from '@/components/ui';
import type { ID } from '@/domain/models';
import { canManageInvites } from '@/domain/permissions';
import { useToast } from '@/providers/ToastProvider';
import { formatDateTime } from '@/utils/dates';
import { spacing } from '@/theme';

import { useInvite, useMemberDirectory, useRegenerateInvite, useRoom } from './hooks';

export function InvitesScreen({ roomId }: { roomId: ID }) {
  const toast = useToast();
  const room = useRoom(roomId);
  const invite = useInvite(roomId);
  const { directory } = useMemberDirectory(roomId);
  const regenerate = useRegenerateInvite(roomId);
  const [confirm, setConfirm] = useState(false);
  const [openedAt] = useState(() => Date.now());
  const isOwner = canManageInvites(directory?.current);

  if (invite.isPending) {
    return (
      <Screen>
        <LoadingSkeleton lines={3} label="Loading invite" />
      </Screen>
    );
  }
  if (invite.isError) {
    return (
      <Screen>
        <ErrorState error={invite.error} onRetry={() => invite.refetch()} />
      </Screen>
    );
  }

  const code = invite.data.code;
  const expired = Date.parse(invite.data.expiresAt) < openedAt;
  const usedUp = invite.data.useCount >= invite.data.maxUses;
  const spoken = code.split('').join(' ');

  return (
    <Screen testID="invites-screen">
      <AppText variant="body" tone="secondary">
        {
          "Share this code only with your roommates. Anyone with it can join and see the room's expenses until it expires."
        }
      </AppText>
      <Card tone="primary">
        <View style={styles.codeBox}>
          <AppText variant="subhead" tone="secondary">
            Join code
          </AppText>
          <AppText
            variant="display"
            numeric
            style={styles.code}
            accessibilityLabel={`Join code ${spoken}`}
            selectable
            testID="invite-code">
            {code}
          </AppText>
          <AppText
            variant="footnote"
            tone={expired || usedUp ? 'danger' : 'secondary'}
            align="center">
            {expired
              ? 'This code has expired. Make a new one.'
              : usedUp
                ? 'This code has been used up. Make a new one.'
                : `Expires ${formatDateTime(invite.data.expiresAt)} · used ${invite.data.useCount} of ${invite.data.maxUses} times`}
          </AppText>
        </View>
      </Card>
      <View style={styles.actions}>
        <Button
          title="Copy code"
          icon="copy"
          variant="secondary"
          onPress={async () => {
            await Clipboard.setStringAsync(code);
            toast.show('Code copied', 'info');
          }}
          style={styles.flex}
        />
        <Button
          title="Share"
          icon="invite"
          onPress={() =>
            Share.share({
              message: `Join ${room.data?.name ?? 'our room'} on MyRoomie with code ${code}`,
            })
          }
          style={styles.flex}
        />
      </View>
      {isOwner ? (
        <Button
          title="Make a new code"
          icon="refresh"
          variant="ghost"
          onPress={() => setConfirm(true)}
          testID="invite-regenerate"
        />
      ) : (
        <AppText variant="footnote" tone="muted">
          Only the room owner can make a new code.
        </AppText>
      )}

      <ConfirmDialog
        visible={confirm}
        title="Make a new code?"
        message="The current code stops working right away. Anyone who has not joined yet will need the new one."
        confirmLabel="Make new code"
        loading={regenerate.isPending}
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          if (!directory?.current || regenerate.isPending) return;
          regenerate.mutate(directory.current.id, {
            onSuccess: () => {
              setConfirm(false);
              toast.show('New code ready');
            },
          });
        }}>
        {regenerate.error ? (
          <AppText variant="footnote" tone="danger" accessibilityRole="alert">
            {describeError(regenerate.error).message}
          </AppText>
        ) : null}
      </ConfirmDialog>
    </Screen>
  );
}

const styles = StyleSheet.create({
  codeBox: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.sm },
  code: { letterSpacing: 6 },
  actions: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  flex: { flex: 1, minWidth: 140 },
});
