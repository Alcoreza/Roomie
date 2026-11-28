import type { SupabaseClient, User as AuthUser } from '@supabase/supabase-js';

import { isPrivilegedSupabaseKey } from '@/config/env';
import { isRepositoryError } from '@/data/contracts';

import { toRepositoryError } from '../errors';
import { toActivity, toBalances, toExpense } from '../mappers';
import { createSupabaseRepositories } from '../repositories';

const savedAuthUser = {
  id: 'user-1',
  email: 'alex@example.com',
  user_metadata: { display_name: '  Alex\u0000   Rivera  ' },
} as unknown as AuthUser;

function clientWithAuth(auth: Record<string, jest.Mock>): SupabaseClient {
  return { auth } as unknown as SupabaseClient;
}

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
      description: null,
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
    expect(expense.description).toBeUndefined();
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

describe('Supabase Auth error mapping', () => {
  it('explains when the hosted email provider cannot send to the address', () => {
    const error = toRepositoryError({
      code: 'email_address_not_authorized',
      status: 422,
      message: 'Email address not authorized',
    });

    expect(error.code).toBe('validation');
    expect(error.message).toContain('configure email delivery');
  });

  it('explains when email registration is disabled', () => {
    const error = toRepositoryError({
      code: 'email_provider_disabled',
      status: 400,
      message: 'Email provider is disabled',
    });

    expect(error.code).toBe('forbidden');
    expect(error.message).toContain('Email registration is temporarily unavailable');
  });
});

describe('Supabase auth repository', () => {
  it('signs out only the current device', async () => {
    const signOut = jest.fn().mockResolvedValue({ error: null });
    const repositories = createSupabaseRepositories(clientWithAuth({ signOut }));

    await repositories.auth.signOut();

    expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('restores a saved session while offline without requesting the profile again', async () => {
    const getSession = jest.fn().mockResolvedValue({
      data: { session: { user: savedAuthUser } },
      error: null,
    });
    const getUser = jest.fn().mockResolvedValue({
      data: { user: null },
      error: { name: 'AuthRetryableFetchError', message: 'Failed to fetch' },
    });
    const repositories = createSupabaseRepositories(clientWithAuth({ getSession, getUser }));

    await expect(repositories.auth.restoreSession()).resolves.toEqual({
      id: 'user-1',
      displayName: 'Alex Rivera',
      email: 'alex@example.com',
    });
  });
});
