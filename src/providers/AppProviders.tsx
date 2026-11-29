import type { QueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { ID, User } from '@/domain/models';

import { QueryProvider } from './QueryProvider';
import { SessionProvider } from './SessionProvider';
import { ToastProvider } from './ToastProvider';

export function AppProviders({
  children,
  queryClient,
  initialUser,
  initialRoomId,
}: {
  children: ReactNode;
  queryClient?: QueryClient;
  initialUser?: User | null;
  initialRoomId?: ID | null;
}) {
  return (
    <SafeAreaProvider>
      {/* Tracks the keyboard frame for Screen (fields stay visible above it on Android and iOS). */}
      <KeyboardProvider>
        <QueryProvider client={queryClient}>
          <SessionProvider initialUser={initialUser} initialRoomId={initialRoomId}>
            <ToastProvider>{children}</ToastProvider>
          </SessionProvider>
        </QueryProvider>
      </KeyboardProvider>
    </SafeAreaProvider>
  );
}
