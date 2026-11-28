/**
 * Read-only production smoke test for the publishable-key/anonymous role.
 *
 * This deliberately does not sign in or create data. It verifies that the public mobile key
 * cannot read room data or invoke a write RPC. Run manually with `npm run test:db:live-anon`.
 */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadEnvFile } from 'node:process';

import { createClient } from '@supabase/supabase-js';

const envFile = resolve('.env.local');
if (existsSync(envFile)) loadEnvFile(envFile);

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

assert(url, 'EXPO_PUBLIC_SUPABASE_URL is required in .env.local.');
assert(publishableKey, 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY is required in .env.local.');
assert(
  !publishableKey.startsWith('sb_secret_'),
  'Never run a client smoke test with a secret key.',
);
const jwtPayload = publishableKey.split('.')[1];
if (jwtPayload) {
  let role;
  try {
    role = JSON.parse(Buffer.from(jwtPayload, 'base64url').toString('utf8')).role;
  } catch {
    role = undefined;
  }
  assert.notEqual(role, 'service_role', 'Never run a client smoke test with a service-role key.');
}

const client = createClient(url, publishableKey, {
  auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
});

const rooms = await client.from('rooms').select('id').limit(1);
assert(rooms.error, 'Anonymous room reads unexpectedly succeeded.');
assert.equal(rooms.error.code, '42501', `Expected permission denied, got ${rooms.error.code}.`);

const createRoom = await client.rpc('create_room', { p_name: 'Must not be created' });
assert(createRoom.error, 'Anonymous create_room unexpectedly succeeded.');
assert.equal(
  createRoom.error.code,
  '42501',
  `Expected permission denied from create_room, got ${createRoom.error.code}.`,
);

console.log('ok  anonymous users cannot read rooms or call create_room');
