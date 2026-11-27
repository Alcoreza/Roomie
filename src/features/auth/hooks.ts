import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { authRepository } from '@/data';
import { useSession } from '@/providers/SessionProvider';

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

export function useSignOut() {
  const { setUser } = useSession();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authRepository.signOut,
    onSettled: () => {
      // Drop every cached room record so the next person on this phone sees nothing.
      queryClient.clear();
      setUser(null);
    },
  });
}
