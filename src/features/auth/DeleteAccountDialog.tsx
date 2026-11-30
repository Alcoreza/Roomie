import { describeError } from '@/components/feedback';
import { AppText, ConfirmDialog } from '@/components/ui';

import { useDeleteAccount } from './hooks';

/**
 * Confirms and runs account deletion (required by Google Play and the App Store). The server
 * keeps rooms and their records for the other roommates, so balances stay correct.
 */
const MESSAGE =
  "This can't be undone. Your sign-in and email are removed. Your rooms and their records stay for your roommates, where you'll show as “Former roommate”. If you own a room, it passes to the roommate who joined first.";

export function DeleteAccountDialog({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const deleteAccount = useDeleteAccount();

  return (
    <ConfirmDialog
      visible={visible}
      title="Delete your account?"
      message={MESSAGE}
      confirmLabel="Delete account"
      cancelLabel="Keep my account"
      destructive
      loading={deleteAccount.isPending}
      onCancel={() => {
        deleteAccount.reset();
        onClose();
      }}
      onConfirm={() => deleteAccount.mutate()}
      testID="delete-account-dialog">
      {deleteAccount.error ? (
        <AppText variant="footnote" tone="danger" accessibilityRole="alert">
          {describeError(deleteAccount.error).message}
        </AppText>
      ) : null}
    </ConfirmDialog>
  );
}
