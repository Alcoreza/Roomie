import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { roomRepository } from '@/data';
import { DELETED_MEMBER_NAME } from '@/domain/labels';
import type { ID, RoomMember } from '@/domain/models';
import { useSession, useSignedInUser } from '@/providers/SessionProvider';

import { activityKeys, roomKeys } from '../queryKeys';

export function useMyRooms() {
  const user = useSignedInUser();
  return useQuery({
    queryKey: roomKeys.mine(user.id),
    queryFn: () => roomRepository.listForUser(user.id),
  });
}

export function useRoom(roomId: ID) {
  return useQuery({
    queryKey: roomKeys.detail(roomId),
    queryFn: () => roomRepository.getById(roomId),
  });
}

export function useRoomMembers(roomId: ID) {
  return useQuery({
    queryKey: roomKeys.members(roomId),
    queryFn: () => roomRepository.listMembers(roomId),
  });
}

export interface MemberDirectory {
  /** Active members in room order (owner first, then by join date). */
  active: RoomMember[];
  byId: Map<ID, RoomMember>;
  /** Display name, or "Former member" for people who left. Never blank. */
  nameOf: (memberId: ID) => string;
  /** "You" for the signed-in member, otherwise the first name. */
  shortNameOf: (memberId: ID) => string;
  current: RoomMember | undefined;
}

export function buildDirectory(members: RoomMember[], currentUserId: ID): MemberDirectory {
  const byId = new Map(members.map((m) => [m.id, m]));
  const active = members
    .filter((m) => m.status === 'active')
    .sort(
      (a, b) =>
        (a.role === 'owner' ? -1 : 0) - (b.role === 'owner' ? -1 : 0) ||
        a.joinedAt.localeCompare(b.joinedAt),
    );
  const current = active.find((m) => m.userId === currentUserId);
  const nameOf = (id: ID) => {
    const m = byId.get(id);
    if (!m) return 'Former member';
    if (m.status === 'active' || m.displayName === DELETED_MEMBER_NAME) return m.displayName;
    return `${m.displayName} (left)`;
  };
  const shortNameOf = (id: ID) => {
    if (id === current?.id) return 'You';
    const name = nameOf(id);
    return name === DELETED_MEMBER_NAME ? name : (name.split(' ')[0] ?? name);
  };
  return { active, byId, nameOf, shortNameOf, current };
}

/** Members plus name helpers and the signed-in member. */
export function useMemberDirectory(roomId: ID) {
  const user = useSignedInUser();
  const query = useRoomMembers(roomId);
  const directory = useMemo(
    () => (query.data ? buildDirectory(query.data, user.id) : null),
    [query.data, user.id],
  );
  return { ...query, directory };
}

export function useCreateRoom() {
  const user = useSignedInUser();
  const { selectRoom } = useSession();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => roomRepository.create({ name, ownerUserId: user.id }),
    onSuccess: async (room) => {
      await queryClient.invalidateQueries({ queryKey: roomKeys.mine(user.id) });
      selectRoom(room.id);
    },
  });
}

export function useInvitePreview() {
  return useMutation({ mutationFn: (code: string) => roomRepository.previewByCode(code) });
}

export function useJoinRoom() {
  const user = useSignedInUser();
  const { selectRoom } = useSession();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => roomRepository.joinByCode({ userId: user.id, code }),
    onSuccess: async (room) => {
      await queryClient.invalidateQueries({ queryKey: roomKeys.mine(user.id) });
      selectRoom(room.id);
    },
  });
}

export function useInvite(roomId: ID) {
  return useQuery({
    queryKey: roomKeys.invite(roomId),
    queryFn: () => roomRepository.getInvite(roomId),
  });
}

export function useRegenerateInvite(roomId: ID) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (actorMemberId: ID) => roomRepository.regenerateInvite({ roomId, actorMemberId }),
    onSuccess: (invite) => {
      queryClient.setQueryData(roomKeys.invite(roomId), invite);
      void queryClient.invalidateQueries({ queryKey: activityKeys.room(roomId) });
    },
  });
}
