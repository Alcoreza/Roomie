import { isPrivilegedSupabaseKey } from '@/config/env';
import { isRepositoryError } from '@/data/contracts';

import { toRepositoryError } from '../errors';
import { toActivity, toBalances, toExpense } from '../mappers';

describe('toRepositoryError', () => {
  it('passes through the error code and message from our RPC checks', () => {
    const error = toRepositoryError({
      code: 'P0001',
      hint: 'forbidden',
      message: 'Only the room owner can void records.',
    });
    expect(isRepositoryError(error)).toBe(true);
    expect(error.code).toBe('forbidden');
    expect(error.message).toBe('Only the room owner can void records.');
  });

  it('hides messages it does not recognise', () => {
    const error = toRepositoryError({ code: 'XX000', message: 'internal: relation foo at line 3' });
    expect(error.code).toBe('validation');
    expect(error.message).not.toMatch(/relation|line/);
  });

  it('maps network, auth and permission errors', () => {
    expect(toRepositoryError(new TypeError('Network request failed')).code).toBe('network');
    expect(toRepositoryError({ code: 'invalid_credentials', message: 'x' }).code).toBe(
      'invalid_credentials',
    );
    expect(toRepositoryError({ code: 'email_not_confirmed', message: 'x' }).code).toBe(
      'email_not_confirmed',
    );
    expect(toRepositoryError({ code: '42501', message: 'permission denied' }).code).toBe(
      'forbidden',
    );
    expect(toRepositoryError({ status: 429, message: 'slow down' }).code).toBe('rate_limited');
  });
});

describe('mappers', () => {
  it('maps an expense row with shares and ISO dates', () => {
    const expense = toExpense({
      id: 'e1',
      room_id: 'r1',
      payer_member_id: 'm1',
      category: 'meralco',
      meralco_billing: 'prepaid',
      split_mode: 'equal',
      amount_centavos: 10000,
      currency: 'PHP',
      paid_at: '2026-11-28 10:00:00+00',
      note: null,
      external_reference: null,
      status: 'active',
      created_by_member_id: 'm1',
      created_at: '2026-11-28 10:01:00+00',
      voided_at: null,
      voided_by_member_id: null,
      expense_shares: [{ member_id: 'm1', amount_centavos: 10000 }],
    });
    expect(expense.paidAt).toBe('2026-11-28T10:00:00.000Z');
    expect(expense.note).toBeUndefined();
    expect(expense.shares).toEqual([{ memberId: 'm1', amountCentavos: 10000 }]);
  });

  it('keeps only the activity metadata that is present', () => {
    const event = toActivity({
      id: 'a1',
      room_id: 'r1',
      actor_member_id: 'm1',
      type: 'room_created',
      entity_id: 'r1',
      amount_centavos: null,
      category: null,
      counterpart_member_id: null,
      created_at: '2026-11-28T10:00:00Z',
    });
    expect(event.metadata).toEqual({});
  });

  it('sorts balances like the domain calculation', () => {
    const rows = toBalances([
      { debtor_member_id: 'b', creditor_member_id: 'a', amount_centavos: 100 },
      { debtor_member_id: 'c', creditor_member_id: 'a', amount_centavos: 300 },
    ]);
    expect(rows.map((r) => r.debtorMemberId)).toEqual(['c', 'b']);
  });
});

describe('isPrivilegedSupabaseKey', () => {
  const jwt = (payload: object) =>
    `x.${globalThis.btoa(JSON.stringify(payload)).replace(/=+$/, '')}.y`;

  it('rejects secret and service-role keys', () => {
    expect(isPrivilegedSupabaseKey('sb_secret_abc')).toBe(true);
    expect(isPrivilegedSupabaseKey(jwt({ role: 'service_role' }))).toBe(true);
  });

  it('accepts publishable and anon keys', () => {
    expect(isPrivilegedSupabaseKey('sb_publishable_abc')).toBe(false);
    expect(isPrivilegedSupabaseKey(jwt({ role: 'anon' }))).toBe(false);
  });
});
