// send-reminder: delivers a manual payment reminder as a push notification.
//
// Flow (every check that matters happens in the database, see
// supabase/migrations/20261129070000_payment_reminders.sql):
//   1. The platform verifies the caller's JWT (verify_jwt stays on).
//   2. `create_payment_reminder` runs AS THE CALLER (their JWT, publishable key), so RLS and
//      the RPC's own checks decide: same room, recipient owes the caller, cooldown, rate limit,
//      mute. The caller never sees anyone's push token.
//   3. Only then the secret key claims that one reminder (at most once, within 5 minutes) to
//      read the recipient's tokens, and sends through the Expo Push API.
//   4. If nothing could be delivered, the reminder is released so it doesn't start the
//      cooldown. Tokens Expo reports as DeviceNotRegistered are forgotten.
import { createClient } from 'npm:@supabase/supabase-js@2.119.2';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

function formatPHP(centavos: number): string {
  return `₱${(centavos / 100).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

const KNOWN_CODES = new Set(['not_found', 'forbidden', 'validation', 'rate_limited']);

interface PushTicket {
  status: 'ok' | 'error';
  details?: { error?: string };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return fail('validation', 'Use POST.', 405);

  const authorization = req.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) {
    return fail('forbidden', 'Please sign in again.', 401);
  }

  let roomId: unknown;
  let toMemberId: unknown;
  try {
    ({ roomId, toMemberId } = await req.json());
  } catch {
    return fail('validation', 'Some details were not accepted.', 400);
  }
  if (
    typeof roomId !== 'string' ||
    !UUID.test(roomId) ||
    typeof toMemberId !== 'string' ||
    !UUID.test(toMemberId)
  ) {
    return fail('validation', 'Some details were not accepted.', 400);
  }

  const url = Deno.env.get('SUPABASE_URL')!;
  const asCaller = createClient(url, key('publishable'), {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 2. Every rule is checked by the database, as the caller.
  const { data: rows, error } = await asCaller.rpc('create_payment_reminder', {
    p_room_id: roomId,
    p_to_member_id: toMemberId,
  });
  if (error) {
    if (error.code === 'P0001' && error.hint && KNOWN_CODES.has(error.hint)) {
      const status =
        error.hint === 'not_found'
          ? 404
          : error.hint === 'rate_limited'
            ? 429
            : error.hint === 'forbidden'
              ? 403
              : 400;
      return fail(error.hint, error.message, status);
    }
    if (error.code === 'PGRST301' || error.code === '42501') {
      return fail('forbidden', 'Please sign in again.', 401);
    }
    console.error('create_payment_reminder failed', error.code);
    return fail('validation', 'Something went wrong. Please try again.', 500);
  }
  const result = (
    rows as { status: string; reminder_id: string | null; next_allowed_at: string | null }[]
  )[0];
  if (!result) return fail('validation', 'Something went wrong. Please try again.', 500);
  if (result.status !== 'ok' || !result.reminder_id) {
    return json({ status: result.status, nextAllowedAt: result.next_allowed_at });
  }

  // 3. Deliver. The secret key is used only for this one reminder.
  const admin = createClient(url, key('secret'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const release = () =>
    admin.rpc('release_payment_reminder', { p_reminder_id: result.reminder_id });

  const { data: claimed, error: claimError } = await admin.rpc('claim_payment_reminder', {
    p_reminder_id: result.reminder_id,
  });
  const target = (
    claimed as
      | {
          tokens: string[];
          sender_name: string;
          room_id: string;
          room_name: string;
          amount_centavos: number;
        }[]
      | null
  )?.[0];
  if (claimError || !target || target.tokens.length === 0) {
    await release();
    return json({ status: 'unreachable', nextAllowedAt: null });
  }

  const messages = target.tokens.slice(0, 10).map((to) => ({
    to,
    title: target.room_name,
    body: `${target.sender_name} reminded you about ${formatPHP(Number(target.amount_centavos))}`,
    data: { type: 'payment_reminder', roomId: target.room_id },
    sound: 'default',
    channelId: 'reminders',
    priority: 'high',
    ttl: 60 * 60 * 24,
  }));

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Encoding': 'gzip, deflate',
    'Content-Type': 'application/json',
  };
  // Optional: Expo "enhanced push security" access token.
  const expoToken = Deno.env.get('EXPO_ACCESS_TOKEN');
  if (expoToken) headers.Authorization = `Bearer ${expoToken}`;

  let tickets: PushTicket[] = [];
  try {
    const response = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify(messages),
    });
    const body = (await response.json()) as { data?: PushTicket[] };
    tickets = response.ok && Array.isArray(body.data) ? body.data : [];
    if (!response.ok) console.error('Expo push rejected the request', response.status);
  } catch (e) {
    console.error('Expo push request failed', e instanceof Error ? e.message : 'unknown');
  }

  const dead = messages
    .filter(
      (_, i) =>
        tickets[i]?.status === 'error' && tickets[i]?.details?.error === 'DeviceNotRegistered',
    )
    .map((m) => m.to);
  if (dead.length > 0) await admin.rpc('forget_push_tokens', { p_tokens: dead });

  if (!tickets.some((t) => t.status === 'ok')) {
    await release();
    if (dead.length === messages.length)
      return json({ status: 'unreachable', nextAllowedAt: null });
    return fail('network', "We couldn't send the reminder. Try again in a moment.", 502);
  }

  return json({ status: 'sent', nextAllowedAt: result.next_allowed_at });
});
