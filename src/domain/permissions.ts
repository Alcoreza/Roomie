import type { ID, RoomMember } from './models';

/**
 * UI hints only: these decide which buttons to show. The backend enforces the same rules.
 * Voiding (pending product decision 2): the record's creator or the room owner.
 */
export function canVoidRecord(actor: RoomMember | undefined, createdByMemberId: ID): boolean {
  if (!actor || actor.status !== 'active') return false;
  return actor.role === 'owner' || actor.id === createdByMemberId;
}

export function canManageInvites(actor: RoomMember | undefined): boolean {
  return actor?.status === 'active' && actor.role === 'owner';
}
