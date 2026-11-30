// delete-account: permanently deletes the caller's account (Google Play / App Store rule).
//
// Flow:
//   1. The platform verifies the caller's JWT (verify_jwt stays on), and the user is read from
//      that JWT here: nobody can name another account to delete.
//   2. `prepare_account_deletion` runs AS THE CALLER: it hands rooms they own to the
//      longest-standing roommate, marks their memberships "left", renames them "Former
//      roommate" and deletes their push tokens and reminders
//      (supabase/migrations/20261130100000_account_deletion.sql).
//   3. Only then the secret key deletes the sign-in account, which also ends every session.
import { createClient } from 'npm:@supabase/supabase-js@2.119.2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

function fail(code: string, message: string, status: number): Response {
  return json({ code, message }, status);
}

/** New-style keys (JSON dictionaries) first, legacy keys as a fallback. */
function key(kind: 'publishable' | 'secret'): string {
  const dict = Deno.env.get(
    kind === 'publishable' ? 'SUPABASE_PUBLISHABLE_KEYS' : 'SUPABASE_SECRET_KEYS',
  );
  if (dict) {
    try {
      const parsed = JSON.parse(dict) as Record<string, string>;
      const value = parsed['default'] ?? Object.values(parsed)[0];
      if (value) return value;
    } catch {
      // fall through to the legacy variable
    }
  }
  const legacy = Deno.env.get(
    kind === 'publishable' ? 'SUPABASE_ANON_KEY' : 'SUPABASE_SERVICE_ROLE_KEY',
  );
  if (!legacy) throw new Error(`Missing ${kind} key`);
  return legacy;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return fail('validation', 'Use POST.', 405);

  const authorization = req.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) {
    return fail('forbidden', 'Please sign in again.', 401);
  }
  const jwt = authorization.slice('Bearer '.length);

  const url = Deno.env.get('SUPABASE_URL')!;
  const asCaller = createClient(url, key('publishable'), {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. Who is asking, checked with Auth (not just decoded).
  const { data: userData, error: userError } = await asCaller.auth.getUser(jwt);
  const user = userData?.user;
  if (userError || !user || user.is_anonymous) {
    return fail('forbidden', 'Please sign in again.', 401);
  }

  // 2. Hand over rooms and anonymise, as the caller.
  const { error: prepareError } = await asCaller.rpc('prepare_account_deletion');
  if (prepareError) {
    if (prepareError.code === 'P0001' && prepareError.hint === 'forbidden') {
      return fail('forbidden', 'Please sign in again.', 401);
    }
    console.error('prepare_account_deletion failed', prepareError.code);
    return fail('validation', "We couldn't delete your account. Please try again.", 500);
  }

  // 3. Delete the sign-in account. The secret key is used only for this one user.
  const admin = createClient(url, key('secret'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
  if (deleteError) {
    console.error('deleteUser failed', deleteError.status ?? 'unknown');
    return fail('validation', "We couldn't delete your account. Please try again.", 500);
  }

  return json({ status: 'deleted' });
});
