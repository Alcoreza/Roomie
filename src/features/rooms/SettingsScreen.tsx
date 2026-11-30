import Constants from 'expo-constants';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Rumi } from '@/components/brand/rumi';
import {
  AppText,
  Avatar,
  Card,
  Chip,
  ConfirmDialog,
  HeroCard,
  Icon,
  ListRow,
  Screen,
  SectionHeader,
} from '@/components/ui';
import { dataDevTools } from '@/data';
import type { ID } from '@/domain/models';
import { useSession, useSignedInUser } from '@/providers/SessionProvider';
import { useToast } from '@/providers/ToastProvider';
import { radius, spacing, useColors } from '@/theme';

import { DeleteAccountDialog } from '../auth/DeleteAccountDialog';
import { useSignOut } from '../auth/hooks';
import { RemindersSetting } from '../notifications/RemindersSetting';
import { useMemberDirectory, useRoom } from './hooks';

export function SettingsScreen({ roomId }: { roomId: ID }) {
  const router = useRouter();
  const colors = useColors();
  const toast = useToast();
  const queryClient = useQueryClient();
  const user = useSignedInUser();
  const { selectRoom } = useSession();
  const room = useRoom(roomId);
  const { directory } = useMemberDirectory(roomId);
  const signOut = useSignOut();
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [failureMode, setFailureMode] = useState(dataDevTools?.getFailureMode() ?? 'none');

  return (
    <Screen edgeTop testID="settings-screen">
      <AppText variant="display" accessibilityRole="header">
        Settings
      </AppText>

      <HeroCard testID="settings-profile">
        <View style={styles.profile}>
          <Avatar
            name={user.displayName}
            seed={directory?.current?.id}
            size={56}
            ringColor={colors.onHero}
          />
          <View style={styles.flex}>
            <AppText variant="title2" style={{ color: colors.onHero }} numberOfLines={1}>
              {user.displayName}
            </AppText>
            <AppText variant="subhead" style={{ color: colors.onHero }} numberOfLines={1}>
              {user.email}
            </AppText>
            <View style={[styles.roomPill, { backgroundColor: colors.heroChip }]}>
              <Icon name="room" size={14} color={colors.onHero} />
              <AppText
                variant="caption"
                style={{ color: colors.onHero, flexShrink: 1 }}
                numberOfLines={1}>
                {`${room.data?.name ?? '…'} · ${directory?.current?.role === 'owner' ? 'Owner' : 'Member'}`}
              </AppText>
            </View>
          </View>
          <Rumi size={64} />
        </View>
      </HeroCard>

      <SectionHeader title="Room" />
      <Card padded={false}>
        <ListRow
          title={room.data?.name ?? 'Loading…'}
          leading={<Icon name="room" size={22} color={colors.primary} />}
        />
        <ListRow
          title="Members"
          leading={<Icon name="members" size={22} color={colors.textSecondary} />}
          onPress={() => router.push('/members')}
          divider
          testID="settings-members"
        />
        <ListRow
          title="Invite roommates"
          leading={<Icon name="invite" size={22} color={colors.textSecondary} />}
          onPress={() => router.push('/invites')}
          divider
          testID="settings-invites"
        />
        <ListRow
          title="Switch room"
          leading={<Icon name="swap" size={22} color={colors.textSecondary} />}
          onPress={() => selectRoom(null)}
          divider
          testID="settings-switch-room"
        />
      </Card>

      <SectionHeader title="Notifications" />
      <RemindersSetting />

      <SectionHeader title="Account" />
      <Card padded={false}>
        <ListRow
          title={user.displayName}
          leading={<Avatar name={user.displayName} seed={directory?.current?.id} size={36} />}
        />
        <ListRow
          title="Sign out"
          leading={<Icon name="signOut" size={22} color={colors.danger} />}
          destructive
          showChevron={false}
          onPress={() => setConfirmSignOut(true)}
          divider
          testID="settings-sign-out"
        />
        <ListRow
          title="Delete account"
          leading={<Icon name="trash" size={22} color={colors.danger} />}
          destructive
          showChevron={false}
          onPress={() => setConfirmDelete(true)}
          divider
          testID="settings-delete-account"
        />
      </Card>

      <SectionHeader title="Privacy" />
      <Card>
        <View style={styles.privacy}>
          <Icon name="shield" size={20} color={colors.textSecondary} />
          <AppText variant="subhead" tone="secondary" style={styles.flex}>
            Only members of a room can see its expenses and payments. MyRoomie only keeps your name
            and email, never your Meralco, bank, card or e-wallet logins, and it never moves money.
          </AppText>
        </View>
      </Card>

      {dataDevTools ? (
        <>
          <SectionHeader title="Developer tools" />
          <Card>
            <View style={styles.dev}>
              <AppText variant="subhead" tone="secondary">
                Simulate server problems to check loading, error and retry states.
              </AppText>
              <View
                style={styles.chips}
                accessibilityRole="radiogroup"
                accessibilityLabel="Simulated failure">
                {(['none', 'network', 'not_found'] as const).map((mode) => (
                  <Chip
                    key={mode}
                    label={{ none: 'Normal', network: 'Offline', not_found: 'Not found' }[mode]}
                    selected={failureMode === mode}
                    onPress={() => {
                      dataDevTools?.setFailureMode(mode);
                      setFailureMode(mode);
                      void queryClient.invalidateQueries();
                    }}
                  />
                ))}
              </View>
              <ListRow
                title="Mascot playground"
                leading={<Icon name="sparkles" size={22} color={colors.textSecondary} />}
                onPress={() => router.push('/rumi-playground')}
                testID="settings-rumi-playground"
              />
              <ListRow
                title="Reset demo data"
                leading={<Icon name="refresh" size={22} color={colors.textSecondary} />}
                showChevron={false}
                onPress={() => {
                  dataDevTools?.resetData();
                  setFailureMode('none');
                  void queryClient.invalidateQueries();
                  toast.show('Demo data reset', 'info');
                }}
                testID="settings-reset-data"
              />
            </View>
          </Card>
        </>
      ) : null}

      <AppText variant="footnote" tone="muted" align="center">
        {`MyRoomie ${Constants.expoConfig?.version ?? ''}`}
      </AppText>

      <ConfirmDialog
        visible={confirmSignOut}
        title="Sign out?"
        message="You can sign back in at any time. In demo mode, changes you made are kept until the app restarts."
        confirmLabel="Sign out"
        destructive
        loading={signOut.isPending}
        onCancel={() => setConfirmSignOut(false)}
        onConfirm={() => signOut.mutate()}
      />
      <DeleteAccountDialog visible={confirmDelete} onClose={() => setConfirmDelete(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  roomPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    maxWidth: '100%',
    gap: 4,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.xs,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  privacy: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  flex: { flex: 1 },
  dev: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
});
