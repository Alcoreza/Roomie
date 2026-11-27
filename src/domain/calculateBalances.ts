import type { Expense, ID, MoneyCentavos, PairwiseBalance, Settlement } from './models';

function pairKey(a: ID, b: ID): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

/**
 * Derives who owes whom from active records only.
 *
 * - Each non-payer share of an active expense is debt from that member to the payer.
 * - Each active settlement reduces what the sender owes the receiver.
 * - Voided records are ignored.
 * - Debts are netted per pair only (A↔B). There is no multi-person simplification.
 *
 * The result lists each pair at most once with a positive amount, sorted by amount (largest
 * first), then by member IDs for a stable order.
 */
export function calculatePairwiseBalances(
  expenses: readonly Expense[],
  settlements: readonly Settlement[],
): PairwiseBalance[] {
  // Positive net means the lexicographically smaller ID owes the larger ID.
  const net = new Map<string, number>();

  const addDebt = (debtor: ID, creditor: ID, amount: MoneyCentavos) => {
    if (debtor === creditor || amount === 0) return;
    const key = pairKey(debtor, creditor);
    const direction = debtor < creditor ? 1 : -1;
    net.set(key, (net.get(key) ?? 0) + direction * amount);
  };

  for (const expense of expenses) {
    if (expense.status !== 'active') continue;
    for (const share of expense.shares) {
      addDebt(share.memberId, expense.payerMemberId, share.amountCentavos);
    }
  }

  for (const settlement of settlements) {
    if (settlement.status !== 'active') continue;
    // Paying someone reduces your debt to them, which is the same as them owing you.
    addDebt(settlement.toMemberId, settlement.fromMemberId, settlement.amountCentavos);
  }

  const balances: PairwiseBalance[] = [];
  for (const [key, amount] of net) {
    if (amount === 0) continue;
    const [low, high] = key.split('|') as [ID, ID];
    balances.push(
      amount > 0
        ? { debtorMemberId: low, creditorMemberId: high, amountCentavos: amount }
        : { debtorMemberId: high, creditorMemberId: low, amountCentavos: -amount },
    );
  }

  return balances.sort(
    (a, b) =>
      b.amountCentavos - a.amountCentavos ||
      a.debtorMemberId.localeCompare(b.debtorMemberId) ||
      a.creditorMemberId.localeCompare(b.creditorMemberId),
  );
}

export interface MemberBalanceSummary {
  /** Total the member owes others. */
  owesCentavos: MoneyCentavos;
  /** Total others owe the member. */
  owedCentavos: MoneyCentavos;
}

export function summarizeForMember(
  balances: readonly PairwiseBalance[],
  memberId: ID,
): MemberBalanceSummary {
  let owesCentavos = 0;
  let owedCentavos = 0;
  for (const balance of balances) {
    if (balance.debtorMemberId === memberId) owesCentavos += balance.amountCentavos;
    if (balance.creditorMemberId === memberId) owedCentavos += balance.amountCentavos;
  }
  return { owesCentavos, owedCentavos };
}

/** Current amount `debtor` owes `creditor` (0 if none, or if the debt runs the other way). */
export function amountOwed(balances: readonly PairwiseBalance[], debtor: ID, creditor: ID): number {
  return (
    balances.find((b) => b.debtorMemberId === debtor && b.creditorMemberId === creditor)
      ?.amountCentavos ?? 0
  );
}

export type BalanceContribution =
  | {
      kind: 'expense';
      recordId: ID;
      /** Positive: increases what memberA owes memberB. Negative: decreases it. */
      effectCentavos: MoneyCentavos;
      at: string;
    }
  | { kind: 'settlement'; recordId: ID; effectCentavos: MoneyCentavos; at: string };

/**
 * Explains a pairwise balance: every active record between two members and how much it moved
 * the amount `memberA` owes `memberB`. Newest first.
 */
export function explainPairBalance(
  expenses: readonly Expense[],
  settlements: readonly Settlement[],
  memberA: ID,
  memberB: ID,
): BalanceContribution[] {
  const items: BalanceContribution[] = [];

  for (const expense of expenses) {
    if (expense.status !== 'active') continue;
    let effect = 0;
    if (expense.payerMemberId === memberB) {
      effect += expense.shares.find((s) => s.memberId === memberA)?.amountCentavos ?? 0;
    }
    if (expense.payerMemberId === memberA) {
      effect -= expense.shares.find((s) => s.memberId === memberB)?.amountCentavos ?? 0;
    }
    if (effect !== 0) {
      items.push({
        kind: 'expense',
        recordId: expense.id,
        effectCentavos: effect,
        at: expense.paidAt,
      });
    }
  }

  for (const settlement of settlements) {
    if (settlement.status !== 'active') continue;
    let effect = 0;
    if (settlement.fromMemberId === memberA && settlement.toMemberId === memberB) {
      effect = -settlement.amountCentavos;
    } else if (settlement.fromMemberId === memberB && settlement.toMemberId === memberA) {
      effect = settlement.amountCentavos;
    }
    if (effect !== 0) {
      items.push({
        kind: 'settlement',
        recordId: settlement.id,
        effectCentavos: effect,
        at: settlement.paidAt,
      });
    }
  }

  return items.sort((x, y) => y.at.localeCompare(x.at));
}
