import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { authRepository } from '@/data';
import type { ID, User } from '@/domain/models';

/**
 * Small session (FRONTEND_ARCHITECTURE.md §2). Holds only who is signed in and which room is
 * open. Server data stays in TanStack Query. Tokens never pass through here: with Supabase the
 * auth client keeps them in the app's private storage, and the demo backend keeps none.
 */
interface SessionValue {
  user: User | null;
  activeRoomId: ID | null;
  /** True while a saved sign-in is being checked at launch. */
  restoring: boolean;
  setUser: (user: User | null) => void;
  selectRoom: (roomId: ID | null) => void;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({
  children,
  initialUser = null,
  initialRoomId = null,
}: {
  children: ReactNode;
  initialUser?: User | null;
  initialRoomId?: ID | null;
}) {
  const [user, setUserState] = useState<User | null>(initialUser);
  const [activeRoomId, setActiveRoomId] = useState<ID | null>(initialRoomId);
  const [restoring, setRestoring] = useState(initialUser === null);

  // Restore a saved sign-in once at launch, and sign out locally if the session ends.
  useEffect(() => {
    let active = true;
    if (initialUser === null) {
      authRepository
        .restoreSession()
        .then((restored) => {
          if (active && restored) setUserState((current) => current ?? restored);
        })
        .catch(() => {
          // A failed restore just means signing in again.
        })
        .finally(() => {
          if (active) setRestoring(false);
        });
    }
    const unsubscribe = authRepository.onSessionEnded(() => {
      setUserState(null);
      setActiveRoomId(null);
    });
    return () => {
      active = false;
      unsubscribe();
    };
    // Runs once: initialUser only matters on the first render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = useMemo<SessionValue>(
    () => ({
      user,
      activeRoomId,
      restoring,
      setUser: (next) => {
        setUserState(next);
        if (!next) setActiveRoomId(null);
      },
      selectRoom: setActiveRoomId,
    }),
    [user, activeRoomId, restoring],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside SessionProvider');
  return value;
}

/** For screens inside the signed-in area, where a user is guaranteed by the route guard. */
export function useSignedInUser(): User {
  const { user } = useSession();
  if (!user) throw new Error('No signed-in user');
  return user;
}

/** For screens inside the room area, where a room is guaranteed by the route guard. */
export function useActiveRoomId(): ID {
  const { activeRoomId } = useSession();
  if (!activeRoomId) throw new Error('No active room');
  return activeRoomId;
}
