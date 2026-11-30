import { amountOwed } from '@/domain/calculateBalances';

import { createMockBackend } from '../mockBackend';
import { SEED_IDS } from '../seed';

const { members: M, rooms: R } = SEED_IDS;

async function signedInAs(email: string) {
  const backend = createMockBackend({ latency: { min: 0, max: 0 } });
  await backend.repositories.auth.signIn({ email, password: 'anything' });
  return backend;
}

describe('mock backend', () => {
  it('seeds a room with four members, three Meralco top-ups and a partial settlement', async () => {
    const { repositories } = await signedInAs('alex@example.com');
    const members = await repositories.rooms.listMembers(R.narra);
    const expenses = await repositories.expenses.list(R.narra);
    const settlements = await repositories.settlements.list(R.narra);
    expect(members.filter((m) => m.status === 'active')).toHaveLength(4);
    expect(expenses.filter((e) => e.category === 'meralco').length).toBeGreaterThanOrEqual(3);
    expect(expenses.filter((e) => e.category !== 'meralco').length).toBeGreaterThanOrEqual(2);
    expect(settlements).toHaveLength(1);
  });

  it('returns copies so callers cannot mutate the store', async () => {
    const { repositories } = await signedInAs('alex@example.com');
    const latest = await repositories.expenses.getLatestMeralco(R.narra);
    latest!.amountCentavos = 1;
    const again = await repositories.expenses.getLatestMeralco(R.narra);
    expect(again!.amountCentavos).toBe(30000);
  });

  it('hides rooms from non-members', async () => {
    const { repositories } = await signedInAs('ella@example.com');
    await expect(repositories.expenses.list(R.narra)).rejects.toMatchObject({ code: 'not_found' });
  });

  it('makes a new Meralco top-up the latest and keeps history', async () => {
    const { repositories } = await signedInAs('dana@example.com');
    const created = await repositories.expenses.create({
      roomId: R.narra,
      payerMemberId: M.dana,
      category: 'meralco',
      meralcoBilling: 'prepaid',
      splitMode: 'equal',
      amountCentavos: 40000,
      paidAt: new Date().toISOString(),
      participantMemberIds: [M.alex, M.bea, M.carlo, M.dana],
      createdByMemberId: M.dana,
      idempotencyKey: 'k1',
    });
    expect(created.shares.map((s) => s.amountCentavos)).toEqual([10000, 10000, 10000, 10000]);
    expect((await repositories.expenses.getLatestMeralco(R.narra))!.id).toBe(created.id);
    const meralco = (await repositories.expenses.list(R.narra)).filter(
      (e) => e.category === 'meralco',
    );
    expect(meralco.some((e) => e.id === created.id)).toBe(true);
    expect(meralco.length).toBeGreaterThan(1);
  });

  it('records a prepaid "no split" turn without creating any debt', async () => {
    const { repositories } = await signedInAs('dana@example.com');
    const before = await repositories.balances.getRoomBalances(R.narra);
    const created = await repositories.expenses.create({
      roomId: R.narra,
      payerMemberId: M.dana,
      category: 'meralco',
      meralcoBilling: 'prepaid',
      splitMode: 'none',
      amountCentavos: 30000,
      paidAt: new Date().toISOString(),
      participantMemberIds: [M.alex, M.bea, M.carlo, M.dana],
      createdByMemberId: M.dana,
      idempotencyKey: 'turn',
    });
    expect(created.shares).toEqual([{ memberId: M.dana, amountCentavos: 30000 }]);
    expect(await repositories.balances.getRoomBalances(R.narra)).toEqual(before);
  });

  it('refuses a postpaid bill without a split', async () => {
    const { repositories } = await signedInAs('dana@example.com');
    await expect(
      repositories.expenses.create({
        roomId: R.narra,
        payerMemberId: M.dana,
        category: 'meralco',
        meralcoBilling: 'postpaid',
        splitMode: 'none',
        amountCentavos: 30000,
        paidAt: new Date().toISOString(),
        participantMemberIds: [M.dana],
        createdByMemberId: M.dana,
        idempotencyKey: 'bad',
      }),
    ).rejects.toMatchObject({ code: 'validation' });
  });

  it('needs a description for "other" expenses and drops it elsewhere', async () => {
    const { repositories } = await signedInAs('dana@example.com');
    const base = {
      roomId: R.narra,
      payerMemberId: M.dana,
      splitMode: 'equal' as const,
      amountCentavos: 5000,
      paidAt: new Date().toISOString(),
      participantMemberIds: [M.dana],
      createdByMemberId: M.dana,
    };
    await expect(
      repositories.expenses.create({ ...base, category: 'other', idempotencyKey: 'o1' }),
    ).rejects.toMatchObject({ code: 'validation' });
    const other = await repositories.expenses.create({
      ...base,
      category: 'other',
      description: '  Dish   soap ',
      idempotencyKey: 'o2',
    });
    expect(other.description).toBe('Dish soap');
    const water = await repositories.expenses.create({
      ...base,
      category: 'water',
      description: 'Ignored',
      idempotencyKey: 'o3',
    });
    expect(water.description).toBeUndefined();
  });

  it('ignores a duplicate submission with the same idempotency key', async () => {
    const { repositories } = await signedInAs('bea@example.com');
    const input = {
      roomId: R.narra,
      fromMemberId: M.bea,
      toMemberId: M.alex,
      amountCentavos: 1000,
      method: 'cash' as const,
      paidAt: new Date().toISOString(),
      createdByMemberId: M.bea,
      idempotencyKey: 'same',
    };
    const before = amountOwed(await repositories.balances.getRoomBalances(R.narra), M.bea, M.alex);
    const [a, b] = await Promise.all([
      repositories.settlements.create(input),
      repositories.settlements.create(input),
    ]);
    expect(a.id).toBe(b.id);
    const after = amountOwed(await repositories.balances.getRoomBalances(R.narra), M.bea, M.alex);
    expect(before - after).toBe(1000);
  });

  it('refuses a payment larger than what is owed', async () => {
    const { repositories } = await signedInAs('bea@example.com');
    const owed = amountOwed(await repositories.balances.getRoomBalances(R.narra), M.bea, M.alex);
    await expect(
      repositories.settlements.create({
        roomId: R.narra,
        fromMemberId: M.bea,
        toMemberId: M.alex,
        amountCentavos: owed + 1,
        method: 'cash',
        paidAt: new Date().toISOString(),
        createdByMemberId: M.bea,
        idempotencyKey: 'over',
      }),
    ).rejects.toMatchObject({ code: 'validation' });
  });

  it('lets only the room owner void records', async () => {
    const { repositories } = await signedInAs('carlo@example.com');
    const latest = (await repositories.expenses.getLatestMeralco(R.narra))!;
    // Carlo recorded this expense but is not the owner.
    await expect(repositories.expenses.void(latest.id, M.carlo)).rejects.toMatchObject({
      code: 'forbidden',
    });
  });

  it('refuses to record on behalf of another member', async () => {
    const { repositories } = await signedInAs('bea@example.com');
    await expect(
      repositories.settlements.create({
        roomId: R.narra,
        fromMemberId: M.carlo,
        toMemberId: M.alex,
        amountCentavos: 1000,
        method: 'cash',
        paidAt: new Date().toISOString(),
        createdByMemberId: M.carlo,
        idempotencyKey: 'x',
      }),
    ).rejects.toMatchObject({ code: 'forbidden' });
  });

  it('voids an expense without deleting it and logs activity', async () => {
    const { repositories } = await signedInAs('alex@example.com');
    const latest = (await repositories.expenses.getLatestMeralco(R.narra))!;
    await repositories.expenses.void(latest.id, M.alex);
    const stored = await repositories.expenses.getById(latest.id);
    expect(stored.status).toBe('voided');
    const activity = await repositories.activity.list(R.narra, { limit: 1 });
    expect(activity[0]).toMatchObject({ type: 'expense_voided', entityId: latest.id });
  });

  it('joins by code once and previews the room first', async () => {
    const { repositories } = await signedInAs('dana@example.com');
    const preview = await repositories.rooms.previewByCode('acac-24');
    expect(preview).toMatchObject({ roomName: 'Acacia Hall · Room 210', alreadyMember: false });
    await repositories.rooms.joinByCode({ userId: SEED_IDS.users.dana, code: 'ACAC24' });
    await repositories.rooms.joinByCode({ userId: SEED_IDS.users.dana, code: 'ACAC24' });
    const members = await repositories.rooms.listMembers(R.acacia);
    expect(members.filter((m) => m.userId === SEED_IDS.users.dana)).toHaveLength(1);
    await expect(repositories.rooms.previewByCode('ZZZZZZ')).rejects.toMatchObject({
      code: 'invalid_code',
    });
  });

  it('deletes an account: the room passes on and history shows "Former roommate"', async () => {
    const backend = await signedInAs('alex@example.com');
    const { repositories } = backend;
    await repositories.auth.deleteAccount();
    await expect(
      repositories.auth.signIn({ email: 'alex@example.com', password: 'x' }),
    ).rejects.toMatchObject({ code: 'invalid_credentials' });

    await repositories.auth.signIn({ email: 'bea@example.com', password: 'x' });
    const members = await repositories.rooms.listMembers(R.narra);
    const alex = members.find((m) => m.id === M.alex)!;
    expect(alex.status).toBe('left');
    expect(alex.displayName).toBe('Former roommate');
    const owners = members.filter((m) => m.status === 'active' && m.role === 'owner');
    expect(owners).toHaveLength(1);
    // The ledger is untouched.
    expect((await repositories.expenses.list(R.narra)).length).toBeGreaterThan(0);
  });

  it('simulates network and not-found failures for development', async () => {
    const { repositories, devTools } = await signedInAs('alex@example.com');
    devTools.setFailureMode('network');
    await expect(repositories.expenses.list(R.narra)).rejects.toMatchObject({ code: 'network' });
    devTools.setFailureMode('not_found');
    await expect(repositories.expenses.list(R.narra)).rejects.toMatchObject({ code: 'not_found' });
    devTools.setFailureMode('none');
    await expect(repositories.expenses.list(R.narra)).resolves.toBeDefined();
  });
});
