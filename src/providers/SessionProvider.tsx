import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import type { ID, User } from '@/domain/models';

/**
 * Small mock session (FRONTEND_ARCHITECTURE.md §2). Holds only who is signed in and which room
 * is open. Server data stays in TanStack Query. Nothing here is persisted; no tokens or
 * passwords are kept in memory.
 */
interface SessionValue {
  user: User | null;
  activeRoomId: ID | null;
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

  const value = useMemo<SessionValue>(
    () => ({
      user,
      activeRoomId,
      setUser: (next) => {
        setUserState(next);
        if (!next) setActiveRoomId(null);
      },
      selectRoom: setActiveRoomId,
    }),
    [user, activeRoomId],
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
