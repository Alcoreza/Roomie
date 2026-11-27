import { QueryClient } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';

import type { DataDevTools, Repositories } from '@/data';
import { SEED_IDS } from '@/data/mock/seed';
import type { User } from '@/domain/models';
import { AppProviders } from '@/providers/AppProviders';

export interface TestBackend {
  repositories: Repositories;
  devTools: DataDevTools;
}

export function getTestBackend(): TestBackend {
  return jest.requireMock<{ __backend: TestBackend }>('@/data').__backend;
}

export const ALEX: User = {
  id: SEED_IDS.users.alex,
  displayName: 'Alex Santos',
  email: 'alex@example.com',
};
export const BEA: User = {
  id: SEED_IDS.users.bea,
  displayName: 'Bea Reyes',
  email: 'bea@example.com',
};

/** Signs the mock backend in as `user` and renders inside the app providers with a room open. */
export async function renderSignedIn(
  ui: ReactElement,
  { user = ALEX, beforeRender }: { user?: User; beforeRender?: (b: TestBackend) => void } = {},
) {
  const backend = getTestBackend();
  await backend.repositories.auth.signIn({ email: user.email, password: 'test' });
  beforeRender?.(backend);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
  });
  const result = await render(
    <AppProviders queryClient={queryClient} initialUser={user} initialRoomId={SEED_IDS.rooms.narra}>
      {ui}
    </AppProviders>,
  );
  return { ...result, queryClient, backend };
}

export const mockRouter = {
  push: jest.fn(),
  back: jest.fn(),
  replace: jest.fn(),
  canGoBack: jest.fn(() => true),
  dismissTo: jest.fn(),
};

/** Minimal expo-router stand-in for rendering feature screens outside a navigator. */
export function expoRouterMock() {
  const { createElement, Fragment } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => mockRouter,
    useLocalSearchParams: () => ({}),
    Link: ({ children }: { children: ReactNode }) => createElement(Fragment, null, children),
  };
}
