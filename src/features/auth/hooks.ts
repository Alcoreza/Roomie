import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { authRepository } from '@/data';
import { useSession } from '@/providers/SessionProvider';

import { unregisterThisDevice } from '../notifications/hooks';

export function useDemoAccounts() {
  return useQuery({
    queryKey: ['auth', 'demo-accounts'],
    queryFn: authRepository.listDemoAccounts,
  });
}

export function useSignIn() {
  const { setUser } = useSession();
  return useMutation({
    mutationFn: authRepository.signIn,
    onSuccess: (user) => setUser(user),
  });
}

export function useRegister() {
  const { setUser } = useSession();
  return useMutation({
    mutationFn: authRepository.register,
    onSuccess: (user) => setUser(user),
  });
}

/** Permanently deletes the account, then leaves this phone signed out with nothing cached. */
export function useDeleteAccount() {
  const { setUser } = useSession();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      // While still signed in: stop this phone getting reminders.
      await unregisterThisDevice();
      await authRepository.deleteAccount();
    },
    onSuccess: () => {
      queryClient.clear();
      setUser(null);
    },
  });
}

export function useSignOut() {
  const { setUser } = useSession();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      // While still signed in: stop this phone getting this person's reminders.
      await unregisterThisDevice();
      await authRepository.signOut();
    },
    onSettled: () => {
      // Drop every cached room record so the next person on this phone sees nothing.
      queryClient.clear();
      setUser(null);
    },
  });
}
