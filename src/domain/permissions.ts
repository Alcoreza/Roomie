import type { ID, RoomMember } from './models';

/**
 * UI hints only: these decide which buttons to show. The backend enforces the same rules.
 * Voiding (product decision 2, 2026-11-28): only the room owner (creator/admin) can void.
 */
export function canVoidRecord(actor: RoomMember | undefined, _createdByMemberId?: ID): boolean {
  return actor?.status === 'active' && actor.role === 'owner';
}

/**
 * Only the two people in a payment can record it (2026-11-29): the one who paid or the one who
 * got paid. Everyone else can see balances between other roommates but not change them.
 */
export function canRecordPayment(actor: RoomMember | undefined, fromId: ID, toId: ID): boolean {
  return actor?.status === 'active' && (actor.id === fromId || actor.id === toId);
}

export function canManageInvites(actor: RoomMember | undefined): boolean {
  return actor?.status === 'active' && actor.role === 'owner';
}
