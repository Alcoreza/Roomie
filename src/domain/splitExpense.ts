import type { ExpenseShare, ID, MoneyCentavos, SplitMode } from './models';
import { isValidCentavos } from './money';

export class SplitError extends Error {
  constructor(
    public readonly code:
      'invalid_total' | 'no_participants' | 'duplicate_participant' | 'payer_not_included',
    message: string,
  ) {
    super(message);
    this.name = 'SplitError';
  }
}

/**
 * Splits a total equally using integer arithmetic. The shares always add up to the total
 * exactly; any leftover centavos go to the payer's share so nobody else is charged extra.
 * Share order follows `memberIds`.
 *
 * ₱400.00 among 4 → 4 × ₱100.00
 * ₱100.00 among 3 → others ₱33.33, payer ₱33.34
 */
export function splitExpenseEqually(
  totalCentavos: MoneyCentavos,
  memberIds: readonly ID[],
  payerMemberId: ID,
): ExpenseShare[] {
  if (!isValidCentavos(totalCentavos) || totalCentavos <= 0) {
    throw new SplitError('invalid_total', 'The total must be a positive whole number of centavos.');
  }
  if (memberIds.length === 0) {
    throw new SplitError('no_participants', 'Choose at least one person to split with.');
  }
  if (new Set(memberIds).size !== memberIds.length) {
    throw new SplitError('duplicate_participant', 'A person can only be in the split once.');
  }
  if (!memberIds.includes(payerMemberId)) {
    throw new SplitError('payer_not_included', 'The payer must be included in the split.');
  }

  const base = Math.floor(totalCentavos / memberIds.length);
  const remainder = totalCentavos - base * memberIds.length;

  return memberIds.map((memberId) => ({
    memberId,
    amountCentavos: memberId === payerMemberId ? base + remainder : base,
  }));
}

/**
 * Builds the share snapshot for an expense.
 * `none` means the payer covers the whole amount (their turn), so nobody owes anything.
 */
export function buildShares(
  totalCentavos: MoneyCentavos,
  splitMode: SplitMode,
  memberIds: readonly ID[],
  payerMemberId: ID,
): ExpenseShare[] {
  if (splitMode === 'none') {
    return splitExpenseEqually(totalCentavos, [payerMemberId], payerMemberId);
  }
  return splitExpenseEqually(totalCentavos, memberIds, payerMemberId);
}
