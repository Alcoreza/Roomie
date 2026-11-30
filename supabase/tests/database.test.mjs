// Security and product-rule tests for the Supabase schema. Run with `npm run test:db`.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import { makeDb } from './harness.mjs';

const db = await makeDb();
const results = [];
let passed = 0;

async function test(name, fn) {
  try {
    await fn();
    passed++;
    results.push(`  ok  ${name}`);
  } catch (error) {
    results.push(`FAIL  ${name}\n        ${error.message}`);
  }
}

/** Runs SQL as a Supabase API role with the given JWT claims, inside its own transaction. */
async function as(role, claims, sql, params = []) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('role', $1, true)`, [role]);
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(claims)]);
    return (await tx.query(sql, params)).rows;
  });
}
const signedIn = (u) => (sql, params) =>
  as('authenticated', { sub: u.id, role: 'authenticated' }, sql, params);
const anon = (sql, params) => as('anon', { role: 'anon' }, sql, params);

async function fails(promise, { hint, match } = {}) {
  try {
    await promise;
  } catch (error) {
    if (hint)
      assert.equal(error.hint, hint, `expected hint ${hint}, got ${error.hint}: ${error.message}`);
    if (match) assert.match(error.message, match);
    return error;
  }
  throw new Error('expected an error, but the call succeeded');
}

/** Sign-up writes auth.users as supabase_auth_admin, like Supabase Auth does. */
async function signUp(email, displayName) {
  const rows = await db.transaction(async (tx) => {
    await tx.query(`set local role supabase_auth_admin`);
    const meta = displayName === undefined ? {} : { display_name: displayName };
    return (
      await tx.query(
        `insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id`,
        [email, JSON.stringify(meta)],
      )
    ).rows;
  });
  return { id: rows[0].id, email };
}

const now = () => new Date().toISOString();

const A = await signUp('ana@example.com', 'Ana');
const B = await signUp('ben@example.com', '  Ben \u0007 Cruz  ');
const C = await signUp('olive@example.com', 'Olive');
const D = await signUp('dana@example.com', 'x');
const asA = signedIn(A);
const asB = signedIn(B);
const asC = signedIn(C);
const asD = signedIn(D);

let room;
let code;
let e1;
const members = {};
const label = (id) => Object.keys(members).find((k) => members[k] === id) ?? id;
async function balances() {
  const rows = await asA(`select * from public.get_room_balances($1)`, [room.id]);
  return Object.fromEntries(
    rows.map((b) => [
      `${label(b.debtor_member_id)}>${label(b.creditor_member_id)}`,
      Number(b.amount_centavos),
    ]),
  );
}

await test('sign-up creates a cleaned profile, with a fallback name', async () => {
  const [b] = await asB(`select display_name from public.profiles`);
  assert.equal(b.display_name, 'Ben Cruz');
  const [d] = await asD(`select display_name from public.profiles`);
  assert.equal(d.display_name, 'dana');
});

await test('profiles: people only see their own', async () => {
  const rows = await asA(`select id from public.profiles`);
  assert.deepEqual(
    rows.map((r) => r.id),
    [A.id],
  );
});

await test('create_room makes the caller owner, with an invite and activity', async () => {
  [room] = await asA(`select * from public.create_room($1)`, ['  Unit   4B  ']);
  assert.equal(room.name, 'Unit 4B');
  assert.equal(room.owner_user_id, A.id);
  const m = await asA(`select * from public.room_members where room_id = $1`, [room.id]);
  assert.equal(m.length, 1);
  assert.equal(m[0].role, 'owner');
  members.A = m[0].id;
  const [inv] = await asA(`select * from public.get_room_invite($1)`, [room.id]);
  assert.match(inv.code, /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/);
  assert.equal(inv.max_uses, 6);
  assert.equal(inv.use_count, 0);
  const hours = (new Date(inv.expires_at) - Date.now()) / 3600e3;
  assert.ok(hours > 23.9 && hours <= 24);
  code = inv.code;
  const act = await asA(`select type from public.activity_events where room_id = $1`, [room.id]);
  assert.deepEqual(
    act.map((a) => a.type),
    ['room_created'],
  );
});

await test('create_room validates the name', async () => {
  await fails(asA(`select public.create_room($1)`, ['x']), { hint: 'validation' });
  await fails(asA(`select public.create_room($1)`, ['a'.repeat(61)]), { hint: 'validation' });
});

await test('preview_invite accepts messy input and does not join', async () => {
  const messy = `${code.slice(0, 3).toLowerCase()}-${code.slice(3)}`;
  const [p] = await asB(`select * from public.preview_invite($1)`, [messy]);
  assert.equal(p.status, 'ok');
  assert.equal(p.room_name, 'Unit 4B');
  assert.equal(p.active_member_count, 1);
  assert.equal(p.already_member, false);
  assert.equal((await asB(`select * from public.rooms`)).length, 0);
});

await test('join_room joins once and counts one use per person', async () => {
  const [j] = await asB(`select * from public.join_room($1)`, [code]);
  assert.equal(j.status, 'ok');
  assert.equal(j.room_id, room.id);
  const [again] = await asB(`select * from public.join_room($1)`, [code]);
  assert.equal(again.status, 'ok');
  await asD(`select * from public.join_room($1)`, [code]);
  const [inv] = await asA(`select use_count from public.get_room_invite($1)`, [room.id]);
  assert.equal(inv.use_count, 2);
  const m = await asB(`select id, user_id, role from public.room_members where room_id = $1`, [
    room.id,
  ]);
  assert.equal(m.length, 3);
  members.B = m.find((x) => x.user_id === B.id).id;
  members.D = m.find((x) => x.user_id === D.id).id;
  assert.equal(m.find((x) => x.user_id === B.id).role, 'member');
});

await test('outsiders see nothing and get not_found from RPCs', async () => {
  const tables = [
    'rooms',
    'room_members',
    'expenses',
    'expense_shares',
    'settlements',
    'activity_events',
  ];
  for (const t of tables) {
    assert.equal((await asC(`select * from public.${t}`)).length, 0, t);
  }
  await fails(asC(`select * from public.get_room_invite($1)`, [room.id]), { hint: 'not_found' });
  await fails(asC(`select * from public.get_room_balances($1)`, [room.id]), { hint: 'not_found' });
  await fails(
    asC(`select public.create_expense($1,$2,'water',null,'equal',100,now(),$3,null,null,$4)`, [
      room.id,
      members.A,
      [members.A],
      randomUUID(),
    ]),
    { hint: 'not_found' },
  );
});

await test('anon can read nothing and call nothing', async () => {
  const tables = [
    'profiles',
    'rooms',
    'room_members',
    'expenses',
    'expense_shares',
    'settlements',
    'activity_events',
  ];
  for (const t of tables) {
    await fails(anon(`select * from public.${t}`), { match: /permission denied/ });
  }
  await fails(anon(`select public.create_room('Hack')`), { match: /permission denied/ });
  await fails(anon(`select * from public.preview_invite($1)`, [code]), {
    match: /permission denied/,
  });
});

await test('signed-in users cannot write tables directly', async () => {
  await fails(asA(`insert into public.rooms (name, owner_user_id) values ('Direct', $1)`, [A.id]), {
    match: /permission denied/,
  });
  await fails(asA(`update public.rooms set name = 'Renamed' where id = $1`, [room.id]), {
    match: /permission denied/,
  });
  await fails(asA(`delete from public.room_members where room_id = $1`, [room.id]), {
    match: /permission denied/,
  });
  await fails(asA(`update public.profiles set display_name = 'Zed'`), {
    match: /permission denied/,
  });
  await fails(
    asA(
      `insert into public.activity_events (room_id, actor_member_id, type, entity_id)
       values ($1, $2, 'room_created', $1)`,
      [room.id, members.A],
    ),
    { match: /permission denied/ },
  );
});

await test('the private schema is closed to signed-in users', async () => {
  await fails(asA(`select * from private.room_invites`), { match: /permission denied/ });
  await fails(asA(`select * from private.invite_attempts`), { match: /permission denied/ });
  await fails(asA(`select * from private.room_balances($1)`, [room.id]), {
    match: /permission denied/,
  });
  await fails(asA(`select private.issue_invite($1)`, [room.id]), { match: /permission denied/ });
  await fails(asA(`select private.new_join_code()`), { match: /permission denied/ });
});

await test('anonymous-auth sessions are refused', async () => {
  const claims = { sub: C.id, role: 'authenticated', is_anonymous: true };
  await fails(as('authenticated', claims, `select public.create_room('Anon room')`), {
    hint: 'forbidden',
  });
});

await test('equal split: leftover centavos go to the payer', async () => {
  [e1] = await asB(
    `select * from public.create_expense($1,$2,'meralco','prepaid','equal',10000,now(),$3,'  load  ',null,$4)`,
    [room.id, members.A, [members.A, members.B, members.D], randomUUID()],
  );
  assert.equal(e1.created_by_member_id, members.B);
  assert.equal(e1.note, 'load');
  const shares = await asB(
    `select member_id, amount_centavos from public.expense_shares where expense_id = $1`,
    [e1.id],
  );
  const byMember = Object.fromEntries(
    shares.map((s) => [label(s.member_id), Number(s.amount_centavos)]),
  );
  assert.deepEqual(byMember, { A: 3334, B: 3333, D: 3333 });
});

await test('the same idempotency key returns the same expense', async () => {
  const key = randomUUID();
  const sql = `select * from public.create_expense($1,$2,'water',null,'equal',500,now(),$3,null,null,$4)`;
  const params = [room.id, members.A, [members.A, members.B], key];
  const [x] = await asA(sql, params);
  const [y] = await asA(sql, params);
  assert.equal(x.id, y.id);
  const [{ n }] = await asA(
    `select count(*)::int n from public.expenses where room_id = $1 and category = 'water'`,
    [room.id],
  );
  assert.equal(n, 1);
});

await test('expense inputs are validated again on the server', async () => {
  const ex = (cat, bill, mode, amt, paid, parts, note = null) =>
    asA(`select public.create_expense($1,$2,$3,$4,$5,$6,$7,$8,$9,null,$10)`, [
      room.id,
      members.A,
      cat,
      bill,
      mode,
      amt,
      paid,
      parts,
      note,
      randomUUID(),
    ]);
  const both = [members.A, members.B];
  const v = (match) => ({ hint: 'validation', match });
  await fails(ex('water', null, 'equal', 100, now(), [members.B]), v(/payer/));
  await fails(ex('water', null, 'equal', 100, now(), [members.A, members.A]), v(/once/));
  await fails(ex('water', null, 'equal', 100, now(), []), v(/at least one/));
  await fails(
    ex('water', null, 'equal', 100, now(), [members.A, randomUUID()]),
    v(/active member/),
  );
  await fails(ex('meralco', null, 'equal', 100, now(), both), v(/prepaid or postpaid/));
  await fails(ex('meralco', 'postpaid', 'none', 100, now(), both), v(/Postpaid/));
  await fails(ex('water', null, 'equal', 0, now(), both), v(/amount/));
  await fails(ex('water', null, 'equal', 100000001, now(), both), v(/amount/));
  const later = new Date(Date.now() + 3600e3).toISOString();
  await fails(ex('water', null, 'equal', 100, later, both), v(/future/));
  await fails(ex('beer', null, 'equal', 100, now(), both), v(/category/));
  await fails(ex('water', null, 'equal', 100, now(), both, 'n'.repeat(201)), v(/Note/));
});

await test('no split stores one share for the payer, so nobody owes anything', async () => {
  const [e] = await asA(
    `select * from public.create_expense($1,$2,'meralco','prepaid','none',20000,now(),$3,null,null,$4)`,
    [room.id, members.B, [members.A, members.B], randomUUID()],
  );
  const shares = await asA(
    `select member_id, amount_centavos from public.expense_shares where expense_id = $1`,
    [e.id],
  );
  assert.deepEqual(
    shares.map((s) => [label(s.member_id), Number(s.amount_centavos)]),
    [['B', 20000]],
  );
  // Billing type only applies to Meralco and is dropped otherwise.
  const [w] = await asA(
    `select * from public.create_expense($1,$2,'internet','prepaid','equal',200,now(),$3,null,null,$4)`,
    [room.id, members.A, [members.A, members.B], randomUUID()],
  );
  assert.equal(w.meralco_billing, null);
});

await test('"other" expenses need a description, and only they keep one', async () => {
  // Only the payer is in the split, so these expenses leave the balances unchanged.
  const other = (cat, description) =>
    asA(`select * from public.create_expense($1,$2,$3,null,'equal',150,now(),$4,null,null,$5,$6)`, [
      room.id,
      members.A,
      cat,
      [members.A],
      randomUUID(),
      description,
    ]);
  const v = (match) => ({ hint: 'validation', match });
  await fails(other('other', null), v(/Describe what/));
  await fails(other('other', '   '), v(/Describe what/));
  await fails(other('other', 'x'), v(/at least 2/));
  await fails(other('other', 'd'.repeat(61)), v(/60 characters/));
  // Calls written before the description existed still fail for "other" (default null).
  await fails(
    asA(`select public.create_expense($1,$2,'other',null,'equal',150,now(),$3,null,null,$4)`, [
      room.id,
      members.A,
      [members.A],
      randomUUID(),
    ]),
    v(/Describe what/),
  );
  const [e] = await other('other', '  Dish \n soap  ');
  assert.equal(e.description, 'Dish soap');
  // A description sent with any other category is dropped.
  const [g] = await other('groceries', 'Rice');
  assert.equal(g.description, null);
  // The ledger stays read-only: a description can't be changed afterwards.
  await fails(asA(`update public.expenses set description = 'Changed' where id = $1`, [e.id]), {
    match: /permission denied/,
  });
  await fails(
    anon(`select public.create_expense($1,$2,'other',null,'equal',150,now(),$3,null,null,$4,'x')`, [
      room.id,
      members.A,
      [members.A],
      randomUUID(),
    ]),
    { match: /permission denied/ },
  );
});

await test('balances are netted per pair', async () => {
  // Meralco: B and D owe A 33.33 each. Water: B owes A 2.50. Internet: B owes A 1.00.
  assert.deepEqual(await balances(), { 'B>A': 3683, 'D>A': 3333 });
});

await test('payments cannot be more than what is owed', async () => {
  const pay = (from, to, amt) =>
    asB(`select * from public.create_settlement($1,$2,$3,$4,'gcash',now(),null,$5)`, [
      room.id,
      from,
      to,
      amt,
      randomUUID(),
    ]);
  await fails(pay(members.B, members.A, 3684), { hint: 'validation', match: /more than/ });
  await fails(pay(members.A, members.B, 1), { hint: 'validation', match: /Nothing is owed/ });
  await fails(pay(members.B, members.B, 1), { hint: 'validation', match: /different/ });
  await fails(
    asB(`select public.create_settlement($1,$2,$3,100,'paypal',now(),null,$4)`, [
      room.id,
      members.B,
      members.A,
      randomUUID(),
    ]),
    { hint: 'validation' },
  );
  await pay(members.B, members.A, 683);
  await pay(members.B, members.A, 3000);
  assert.deepEqual(await balances(), { 'D>A': 3333 });
  await fails(pay(members.B, members.A, 1), { hint: 'validation', match: /Nothing is owed/ });
});

await test('only the payer or the receiver can record a payment', async () => {
  // D owes A, but B is not part of that payment.
  await fails(
    asB(`select public.create_settlement($1,$2,$3,100,'cash',now(),null,$4)`, [
      room.id,
      members.D,
      members.A,
      randomUUID(),
    ]),
    { hint: 'forbidden', match: /who paid or who got paid/ },
  );
  assert.deepEqual(await balances(), { 'D>A': 3333 });
});

await test('only the owner can void, and voided records leave the balances', async () => {
  await fails(asB(`select public.void_expense($1)`, [e1.id]), { hint: 'forbidden' });
  await fails(asC(`select public.void_expense($1)`, [e1.id]), { hint: 'not_found' });
  await fails(asA(`select public.void_expense($1)`, [randomUUID()]), { hint: 'not_found' });
  await asA(`select public.void_expense($1)`, [e1.id]);
  await asA(`select public.void_expense($1)`, [e1.id]); // a second void is a no-op
  const [v] = await asA(`select status, voided_by_member_id from public.expenses where id = $1`, [
    e1.id,
  ]);
  assert.equal(v.status, 'voided');
  assert.equal(v.voided_by_member_id, members.A);
  // B had paid off 33.33 of Meralco, so with it voided A now owes B 33.33.
  assert.deepEqual(await balances(), { 'A>B': 3333 });
  const [s] = await asA(`select id from public.settlements order by created_at limit 1`);
  await fails(asB(`select public.void_settlement($1)`, [s.id]), { hint: 'forbidden' });
  await asA(`select public.void_settlement($1)`, [s.id]);
  const types = (
    await asA(`select type from public.activity_events where room_id = $1`, [room.id])
  ).map((a) => a.type);
  assert.ok(types.includes('expense_voided'));
  assert.ok(types.includes('settlement_voided'));
});

await test('the ledger is append-only, even for the database owner', async () => {
  await fails(db.query(`update public.expenses set amount_centavos = 1 where id = $1`, [e1.id]), {
    match: /can't be changed/,
  });
  const [w] = (await db.query(`select id from public.expenses where status = 'active' limit 1`))
    .rows;
  await fails(db.query(`update public.expenses set amount_centavos = 1 where id = $1`, [w.id]), {
    match: /only be voided/,
  });
  await fails(db.query(`update public.expense_shares set amount_centavos = 0`), {
    match: /can't be changed/,
  });
  await fails(db.query(`update public.activity_events set type = 'room_created'`), {
    match: /can't be changed/,
  });
  await fails(db.query(`delete from public.expenses where id = $1`, [e1.id]), {
    match: /can't be changed/,
  });
  await fails(
    db.query(`delete from public.settlements where id = (
      select id from public.settlements order by created_at limit 1
    )`),
    { match: /can't be changed/ },
  );
  await fails(db.query(`delete from public.expense_shares where expense_id = $1`, [e1.id]), {
    match: /can't be changed/,
  });
  await fails(
    db.query(`delete from public.activity_events where id = (
      select id from public.activity_events order by created_at limit 1
    )`),
    { match: /can't be changed/ },
  );
});

await test('expense shares must add up to the amount (checked at commit)', async () => {
  await fails(
    db.transaction(async (tx) => {
      await tx.query(
        `insert into public.expenses (room_id, payer_member_id, category, split_mode,
           amount_centavos, paid_at, created_by_member_id, idempotency_key)
         values ($1, $2, 'water', 'equal', 100, now(), $2, gen_random_uuid())`,
        [room.id, members.A],
      );
    }),
    { match: /add up/ },
  );
});

await test('records can only point at members of their own room', async () => {
  const [other] = await asC(`select * from public.create_room('Other room')`);
  const [cm] = await asC(`select id from public.room_members where room_id = $1`, [other.id]);
  await fails(
    db.query(
      `insert into public.settlements (room_id, from_member_id, to_member_id, amount_centavos,
         method, paid_at, created_by_member_id, idempotency_key)
       values ($1, $2, $3, 1, 'cash', now(), $2, gen_random_uuid())`,
      [room.id, members.A, cm.id],
    ),
    { match: /foreign key/ },
  );
});

await test('only the owner can make a new code, and the old one stops working', async () => {
  await fails(asB(`select * from public.regenerate_room_invite($1)`, [room.id]), {
    hint: 'forbidden',
  });
  const [n] = await asA(`select * from public.regenerate_room_invite($1)`, [room.id]);
  assert.notEqual(n.code, code);
  assert.equal(n.use_count, 0);
  const [p] = await asC(`select * from public.preview_invite($1)`, [code]);
  assert.equal(p.status, 'invalid_code');
  assert.equal(p.room_id, null);
  code = n.code;
  const [memberView] = await asB(`select code from public.get_room_invite($1)`, [room.id]);
  assert.equal(memberView.code, code);
});

await test('expired and used-up codes are refused', async () => {
  await db.query(
    `update private.room_invites set expires_at = now() - interval '1 minute' where room_id = $1`,
    [room.id],
  );
  assert.equal(
    (await asC(`select status from public.join_room($1)`, [code]))[0].status,
    'expired_code',
  );
  await db.query(
    `update private.room_invites set expires_at = now() + interval '1 hour', use_count = 6
     where room_id = $1`,
    [room.id],
  );
  assert.equal((await asC(`select status from public.join_room($1)`, [code]))[0].status, 'used_up');
  const [{ n }] = await asC(`select count(*)::int n from public.rooms where id = $1`, [room.id]);
  assert.equal(n, 0);
});

await test('guessing join codes is rate limited', async () => {
  await db.query(`update private.room_invites set use_count = 0 where room_id = $1`, [room.id]);
  const asE = signedIn(await signUp('guesser@example.com', 'Guesser'));
  for (const ch of 'ABCDEFGH') {
    const [r] = await asE(`select status from public.preview_invite($1)`, [`ZZZZZ${ch}`]);
    assert.equal(r.status, 'invalid_code');
  }
  const [blocked] = await asE(`select status from public.join_room($1)`, [code]);
  assert.equal(blocked.status, 'rate_limited');
  const [{ n }] = await asE(`select count(*)::int n from public.rooms`);
  assert.equal(n, 0);
});

await test('join codes use every allowed character about equally', async () => {
  const rows = (await db.query(`select private.new_join_code() c from generate_series(1, 3000)`))
    .rows;
  const counts = {};
  for (const { c } of rows) {
    assert.match(c, /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/);
    for (const ch of c) counts[ch] = (counts[ch] ?? 0) + 1;
  }
  assert.equal(Object.keys(counts).length, 31);
  const expected = 18000 / 31;
  for (const n of Object.values(counts)) assert.ok(Math.abs(n - expected) < expected * 0.25);
});

// ---- Payment reminders ----------------------------------------------------------------------

const service = (sql, params) => as('service_role', { role: 'service_role' }, sql, params);
const tokenFor = (n) => `ExponentPushToken[test-token-${n}-aaaaaaaa]`;
const R = {};

await test('reminders: setup a room where Fe owes Eli', async () => {
  R.eli = await signUp('eli@example.com', 'Eli');
  R.fe = await signUp('fe@example.com', 'Fe');
  R.gio = await signUp('gio@example.com', 'Gio');
  R.asEli = signedIn(R.eli);
  R.asFe = signedIn(R.fe);
  R.asGio = signedIn(R.gio);
  [R.room] = await R.asEli(`select * from public.create_room($1)`, ['Unit 7C']);
  const [inv] = await R.asEli(`select * from public.get_room_invite($1)`, [R.room.id]);
  await R.asFe(`select * from public.join_room($1)`, [inv.code]);
  await R.asGio(`select * from public.join_room($1)`, [inv.code]);
  const m = await R.asEli(`select id, user_id from public.room_members where room_id = $1`, [
    R.room.id,
  ]);
  R.eliM = m.find((x) => x.user_id === R.eli.id).id;
  R.feM = m.find((x) => x.user_id === R.fe.id).id;
  R.gioM = m.find((x) => x.user_id === R.gio.id).id;
  // Eli paid 900 for Eli + Fe: Fe owes Eli 450. Gio owes nobody.
  await R.asEli(
    `select * from public.create_expense($1,$2,'water',null,'equal',90000,now(),$3,null,null,$4)`,
    [R.room.id, R.eliM, [R.eliM, R.feM], randomUUID()],
  );
});

await test('push tokens: only valid Expo tokens, stored privately', async () => {
  await fails(R.asFe(`select public.register_push_token($1, 'android')`, ['not-a-token']), {
    hint: 'validation',
  });
  await fails(R.asFe(`select public.register_push_token($1, 'windows')`, [tokenFor(1)]), {
    hint: 'validation',
  });
  await R.asFe(`select public.register_push_token($1, 'android')`, [tokenFor(1)]);
  await fails(R.asFe(`select * from private.push_tokens`));
  await fails(R.asEli(`select * from private.payment_reminders`));
  await fails(anon(`select public.register_push_token($1, 'android')`, [tokenFor(9)]));
});

await test('a token moves to whoever signs in on that phone', async () => {
  await R.asGio(`select public.register_push_token($1, 'android')`, [tokenFor(2)]);
  await R.asFe(`select public.register_push_token($1, 'android')`, [tokenFor(2)]);
  const rows = (
    await db.query(`select user_id from private.push_tokens where token = $1`, [tokenFor(2)])
  ).rows;
  assert.deepEqual(
    rows.map((r) => r.user_id),
    [R.fe.id],
  );
  // Gio can't remove Fe's token.
  await R.asGio(`select public.unregister_push_token($1)`, [tokenFor(2)]);
  assert.equal(
    (await db.query(`select 1 from private.push_tokens where token = $1`, [tokenFor(2)])).rows
      .length,
    1,
  );
  await R.asFe(`select public.unregister_push_token($1)`, [tokenFor(2)]);
  assert.equal(
    (await db.query(`select 1 from private.push_tokens where token = $1`, [tokenFor(2)])).rows
      .length,
    0,
  );
});

await test('reminders: only to someone who owes you, and never to yourself', async () => {
  const [none] = await R.asEli(`select * from public.create_payment_reminder($1,$2)`, [
    R.room.id,
    R.gioM,
  ]);
  assert.equal(none.status, 'nothing_owed');
  // Fe owes Eli, not the other way round.
  const [back] = await R.asFe(`select * from public.create_payment_reminder($1,$2)`, [
    R.room.id,
    R.eliM,
  ]);
  assert.equal(back.status, 'nothing_owed');
  await fails(R.asEli(`select * from public.create_payment_reminder($1,$2)`, [R.room.id, R.eliM]), {
    hint: 'validation',
  });
  await fails(
    R.asEli(`select * from public.create_payment_reminder($1,$2)`, [R.room.id, members.A]),
    {
      hint: 'validation',
    },
  );
  // Outsiders get not_found.
  await fails(asA(`select * from public.create_payment_reminder($1,$2)`, [R.room.id, R.feM]), {
    hint: 'not_found',
  });
  await fails(anon(`select * from public.create_payment_reminder($1,$2)`, [R.room.id, R.feM]));
});

await test('reminders: muted people are unreachable', async () => {
  await R.asFe(`select public.set_reminders_muted(true)`);
  const [s] = await R.asFe(`select * from public.get_notification_settings()`);
  assert.equal(s.reminders_muted, true);
  const [r] = await R.asEli(`select * from public.create_payment_reminder($1,$2)`, [
    R.room.id,
    R.feM,
  ]);
  assert.equal(r.status, 'unreachable');
  await R.asFe(`select public.set_reminders_muted(false)`);
});

await test('reminders: sent once, then a 20 hour cooldown per pair', async () => {
  const [r] = await R.asEli(`select * from public.create_payment_reminder($1,$2)`, [
    R.room.id,
    R.feM,
  ]);
  assert.equal(r.status, 'ok');
  assert.ok(r.reminder_id);
  R.reminderId = r.reminder_id;
  const [again] = await R.asEli(`select * from public.create_payment_reminder($1,$2)`, [
    R.room.id,
    R.feM,
  ]);
  assert.equal(again.status, 'cooldown');
  const hours = (new Date(again.next_allowed_at) - Date.now()) / 3600e3;
  assert.ok(hours > 19.9 && hours <= 20);
  const cds = await R.asEli(`select * from public.get_reminder_cooldowns($1)`, [R.room.id]);
  assert.deepEqual(
    cds.map((c) => c.to_member_id),
    [R.feM],
  );
  assert.deepEqual(
    await R.asFe(`select * from public.get_reminder_cooldowns($1)`, [R.room.id]),
    [],
  );
});

await test('only the Edge Function role can claim a reminder, and only once', async () => {
  await fails(R.asEli(`select * from public.claim_payment_reminder($1)`, [R.reminderId]));
  await fails(R.asFe(`select * from public.forget_push_tokens($1)`, [[tokenFor(1)]]));
  await fails(R.asEli(`select * from public.release_payment_reminder($1)`, [R.reminderId]));
  const [c] = await service(`select * from public.claim_payment_reminder($1)`, [R.reminderId]);
  assert.deepEqual(c.tokens, [tokenFor(1)]);
  assert.equal(c.sender_name, 'Eli');
  assert.equal(c.room_name, 'Unit 7C');
  assert.equal(Number(c.amount_centavos), 45000);
  assert.deepEqual(
    await service(`select * from public.claim_payment_reminder($1)`, [R.reminderId]),
    [],
  );
});

await test('a failed delivery releases the cooldown; dead tokens are forgotten', async () => {
  await service(`select public.release_payment_reminder($1)`, [R.reminderId]);
  assert.deepEqual(
    await R.asEli(`select * from public.get_reminder_cooldowns($1)`, [R.room.id]),
    [],
  );
  await service(`select public.forget_push_tokens($1)`, [[tokenFor(1)]]);
  const [r] = await R.asEli(`select * from public.create_payment_reminder($1,$2)`, [
    R.room.id,
    R.feM,
  ]);
  assert.equal(r.status, 'unreachable');
});

await test('reminders: at most 10 per sender per hour', async () => {
  await db.query(
    `insert into private.payment_reminders (room_id, from_member_id, to_member_id, sender_user_id, amount_centavos, created_at)
     select $1, $2, $3, $4, 100, now() - interval '30 minutes' from generate_series(1, 10)`,
    [R.room.id, R.eliM, R.gioM, R.eli.id],
  );
  await R.asFe(`select public.register_push_token($1, 'ios')`, [tokenFor(3)]);
  await fails(R.asEli(`select * from public.create_payment_reminder($1,$2)`, [R.room.id, R.feM]), {
    hint: 'rate_limited',
  });
});

await test('abuse limits: 10 new rooms a day per person', async () => {
  const E = await signUp('eve@example.com', 'Eve');
  const asE = signedIn(E);
  for (let i = 0; i < 10; i++) await asE(`select public.create_room($1)`, [`Room ${i}`]);
  await fails(asE(`select public.create_room('One more')`), { hint: 'rate_limited' });
});

await test('abuse limits: at most 30 active people in a room', async () => {
  const F = await signUp('fay@example.com', 'Fay');
  const [r] = await signedIn(F)(`select * from public.create_room('Big house')`);
  await db.query(
    `insert into public.room_members (room_id, display_name, role)
     select $1, 'Guest ' || g, 'member' from generate_series(1, 29) g`,
    [r.id],
  );
  await fails(
    db.query(
      `insert into public.room_members (room_id, display_name, role) values ($1, 'Guest 30', 'member')`,
      [r.id],
    ),
    { hint: 'validation', match: /full/ },
  );
});

await test('abuse limits: 120 new expenses per member per hour; retries are not counted', async () => {
  const G = await signUp('gil@example.com', 'Gil');
  const asG = signedIn(G);
  const [r] = await asG(`select * from public.create_room('Solo')`);
  const [me] = await asG(`select id from public.room_members where room_id = $1`, [r.id]);
  const add = (key) =>
    asG(
      `select * from public.create_expense($1,$2,'water',null,'none',100,now(),null,null,null,$3)`,
      [r.id, me.id, key],
    );
  const first = randomUUID();
  await add(first);
  for (let i = 1; i < 120; i++) await add(randomUUID());
  await fails(add(randomUUID()), { hint: 'rate_limited' });
  const [again] = await add(first);
  assert.equal(again.idempotency_key, first);
});

await test('account deletion: rooms pass on, history stays, the person is anonymised', async () => {
  const H = await signUp('hana@example.com', 'Hana');
  const I = await signUp('ivan@example.com', 'Ivan');
  const J = await signUp('jo@example.com', 'Jo');
  const [asH, asI, asJ] = [signedIn(H), signedIn(I), signedIn(J)];
  const [r] = await asH(`select * from public.create_room('Delete test')`);
  const [inv] = await asH(`select code from public.get_room_invite($1)`, [r.id]);
  await asI(`select * from public.join_room($1)`, [inv.code]);
  await asJ(`select * from public.join_room($1)`, [inv.code]);
  const m = await asH(`select id, user_id from public.room_members where room_id = $1`, [r.id]);
  const id = (u) => m.find((x) => x.user_id === u.id).id;
  await asH(`select * from public.register_push_token($1, 'android')`, [
    'ExponentPushToken[hana-phone-0000000001]',
  ]);
  // Hana paid 300.00 for all three: Ivan and Jo owe her 100.00 each.
  await asH(
    `select * from public.create_expense($1,$2,'water',null,'equal',30000,now(),$3,null,null,$4)`,
    [r.id, id(H), [id(H), id(I), id(J)], randomUUID()],
  );

  await fails(anon(`select public.prepare_account_deletion()`));
  await asH(`select public.prepare_account_deletion()`);
  await asH(`select public.prepare_account_deletion()`); // safe to run twice

  assert.equal((await asH(`select * from public.rooms`)).length, 0);
  const after = await asI(
    `select id, user_id, role, status, display_name from public.room_members where room_id = $1`,
    [r.id],
  );
  const hana = after.find((x) => x.id === id(H));
  assert.equal(hana.status, 'left');
  assert.equal(hana.role, 'member');
  assert.equal(hana.display_name, 'Former roommate');
  assert.equal(after.find((x) => x.id === id(I)).role, 'owner');
  assert.equal(after.find((x) => x.id === id(J)).role, 'member');
  const [room] = await asI(`select owner_user_id from public.rooms where id = $1`, [r.id]);
  assert.equal(room.owner_user_id, I.id);
  const debts = await asI(`select * from public.get_room_balances($1)`, [r.id]);
  assert.equal(debts.length, 2);
  assert.ok(
    debts.every((d) => d.creditor_member_id === id(H) && Number(d.amount_centavos) === 10000),
  );
  const tokens = await db.query(`select 1 from private.push_tokens where user_id = $1`, [H.id]);
  assert.equal(tokens.rows.length, 0);
  // The new owner can void now.
  const [e] = await asI(`select id from public.expenses where room_id = $1`, [r.id]);
  await asI(`select public.void_expense($1)`, [e.id]);

  // Then the Edge Function deletes the sign-in account.
  await db.transaction(async (tx) => {
    await tx.query(`set local role supabase_auth_admin`);
    await tx.query(`delete from auth.users where id = $1`, [H.id]);
  });
  const gone = await db.query(`select user_id from public.room_members where id = $1`, [id(H)]);
  assert.equal(gone.rows[0].user_id, null);
  assert.equal(
    (await db.query(`select 1 from public.profiles where id = $1`, [H.id])).rows.length,
    0,
  );
});

await test('account deletion: a room with nobody left keeps its records and no owner', async () => {
  const K = await signUp('kai@example.com', 'Kai');
  const asK = signedIn(K);
  const [r] = await asK(`select * from public.create_room('Solo room')`);
  await asK(`select public.prepare_account_deletion()`);
  const room = await db.query(`select owner_user_id from public.rooms where id = $1`, [r.id]);
  assert.equal(room.rows[0].owner_user_id, null);
  const active = await db.query(
    `select 1 from public.room_members where room_id = $1 and status = 'active'`,
    [r.id],
  );
  assert.equal(active.rows.length, 0);
});

await test('RLS is on everywhere and API roles have no write grants', async () => {
  const noRls = (
    await db.query(`select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname in ('public', 'private') and c.relkind = 'r' and not c.relrowsecurity`)
  ).rows;
  assert.deepEqual(noRls, []);
  const writes = (
    await db.query(`select table_schema, table_name, grantee, privilege_type
      from information_schema.role_table_grants
      where table_schema in ('public', 'private')
        and grantee in ('anon', 'authenticated', 'PUBLIC') and privilege_type <> 'SELECT'`)
  ).rows;
  assert.deepEqual(writes, []);
  const anonExec = (
    await db.query(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname in ('public', 'private') and has_function_privilege('anon', p.oid, 'execute')`)
  ).rows;
  assert.deepEqual(anonExec, []);
  const definerWithoutPath = (
    await db.query(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname in ('public', 'private') and p.prosecdef
        and not exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%')`)
  ).rows;
  assert.deepEqual(definerWithoutPath, []);
});

console.log(results.join('\n'));
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
