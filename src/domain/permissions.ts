import type { ID, RoomMember } from './models';

/**
 * UI hints only: these decide which buttons to show. The backend enforces the same rules.
 * Voiding (product decision 2, 2026-11-28): only the room owner (creator/admin) can void.
 */
export function canVoidRecord(actor: RoomMember | undefined, _createdByMemberId?: ID): boolean {
  return actor?.status === 'active' && actor.role === 'owner';
}

export function canManageInvites(actor: RoomMember | undefined): boolean {
  return actor?.status === 'active' && actor.role === 'owner';
}
