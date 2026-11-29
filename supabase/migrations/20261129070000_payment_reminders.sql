-- Payment reminders: the person who is owed money can nudge a roommate who owes them with a
-- push notification ("Ana reminded you about ₱450.00"). There are no automatic reminders.
--
-- Security model (same rules as the rest of the schema):
--   * Push tokens, mute settings and the reminder log live in `private`, which the Data API
--     does not expose. RLS is on and no API role has any table privilege, so nobody can read
--     another person's push token (a token is enough to send that phone a notification).
--   * Signed-in users manage only their own token and setting, through RPCs that take the
--     user from the session.
--   * `create_payment_reminder` checks everything on the server: the caller and the recipient
--     are active members of the same room, the recipient currently owes the caller, about once
--     a day per pair (20 hours), at most 10 reminders per sender per hour, and the recipient
--     has not muted reminders.
--   * Only the `send-reminder` Edge Function, using the secret key (service_role), can read the
--     recipient's tokens, and only for a reminder created in the last 5 minutes that has not
--     been sent yet.

-- ---------------------------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------------------------

create table private.push_tokens (
  token text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  platform text not null check (platform in ('ios', 'android')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint push_tokens_token_check check (
    char_length(token) between 20 and 200
    and token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]+\]$'
  )
);

create index push_tokens_user_idx on private.push_tokens (user_id, updated_at desc);

create table private.notification_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  reminders_muted boolean not null default false,
  updated_at timestamptz not null default now()
);

create table private.payment_reminders (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  from_member_id uuid not null,
  to_member_id uuid not null,
  sender_user_id uuid not null references auth.users (id) on delete cascade,
  amount_centavos bigint not null check (amount_centavos between 1 and 100000000),
  created_at timestamptz not null default now(),
  dispatched_at timestamptz,
  constraint payment_reminders_from_fkey foreign key (room_id, from_member_id)
    references public.room_members (room_id, id) on delete cascade,
  constraint payment_reminders_to_fkey foreign key (room_id, to_member_id)
    references public.room_members (room_id, id) on delete cascade,
  constraint payment_reminders_distinct_check check (from_member_id <> to_member_id)
);

-- Cooldown lookups (and the from-member foreign key).
create index payment_reminders_pair_idx
  on private.payment_reminders (room_id, from_member_id, to_member_id, created_at desc);
-- The to-member foreign key.
create index payment_reminders_to_idx on private.payment_reminders (room_id, to_member_id);
-- Per-sender rate limit (and the sender foreign key).
create index payment_reminders_sender_idx
  on private.payment_reminders (sender_user_id, created_at desc);

alter table private.push_tokens enable row level security;
alter table private.notification_settings enable row level security;
alter table private.payment_reminders enable row level security;

revoke all on table private.push_tokens, private.notification_settings, private.payment_reminders
from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------------------------
-- Signed-in users: their own device token and setting
-- ---------------------------------------------------------------------------------------------

-- Saves this phone's Expo push token for the caller. A token that belonged to someone else
-- (another account signed in on the same phone before) moves to the caller, so reminders never
-- reach the previous account's owner. Keeps the 10 most recent phones per person.
create function public.register_push_token(p_token text, p_platform text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_token text := btrim(p_token);
begin
  if v_token is null
    or char_length(v_token) not between 20 and 200
    or v_token !~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]+\]$' then
    perform private.fail('validation', 'That device token is not valid.');
  end if;
  if p_platform is null or p_platform not in ('ios', 'android') then
    perform private.fail('validation', 'That device type is not supported.');
  end if;

  insert into private.push_tokens (token, user_id, platform)
  values (v_token, v_uid, p_platform)
  on conflict (token) do update
    set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();

  delete from private.push_tokens t
  where t.user_id = v_uid
    and t.token not in (
      select k.token from private.push_tokens k
      where k.user_id = v_uid
      order by k.updated_at desc
      limit 10
    );
end;
$$;

-- Removes this phone's token from the caller (on sign-out). Other people's tokens are untouched.
create function public.unregister_push_token(p_token text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
begin
  delete from private.push_tokens t where t.token = btrim(p_token) and t.user_id = v_uid;
end;
$$;

create function public.get_notification_settings()
returns table (reminders_muted boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
begin
  return query
  select coalesce(
    (select s.reminders_muted from private.notification_settings s where s.user_id = v_uid),
    false
  );
end;
$$;

create function public.set_reminders_muted(p_muted boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
begin
  if p_muted is null then
    perform private.fail('validation', 'Choose on or off.');
  end if;
  insert into private.notification_settings (user_id, reminders_muted)
  values (v_uid, p_muted)
  on conflict (user_id) do update
    set reminders_muted = excluded.reminders_muted, updated_at = now();
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Reminders
-- ---------------------------------------------------------------------------------------------

-- When the caller can next remind each roommate in this room. Only pairs still cooling down.
create function public.get_reminder_cooldowns(p_room_id uuid)
returns table (to_member_id uuid, next_allowed_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me public.room_members := private.require_membership(p_room_id);
begin
  return query
  select r.to_member_id, max(r.created_at) + interval '20 hours'
  from private.payment_reminders r
  where r.room_id = p_room_id
    and r.from_member_id = v_me.id
    and r.created_at > now() - interval '20 hours'
  group by r.to_member_id;
end;
$$;

-- Records a reminder from the caller to a roommate who owes them. Returns a status instead of
-- raising for the expected outcomes, so the app can explain them:
--   ok           saved; the Edge Function sends it next
--   cooldown     already reminded in the last 20 hours (next_allowed_at says when)
--   nothing_owed the roommate doesn't owe the caller anything right now
--   unreachable  the roommate muted reminders or has no phone with notifications on
create function public.create_payment_reminder(p_room_id uuid, p_to_member_id uuid)
returns table (status text, reminder_id uuid, next_allowed_at timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_me public.room_members := private.require_membership(p_room_id);
  v_to public.room_members;
  v_owed bigint;
  v_last timestamptz;
  v_id uuid;
begin
  if p_to_member_id is not distinct from v_me.id then
    perform private.fail('validation', 'You can''t remind yourself.');
  end if;
  perform private.require_active_member(p_room_id, p_to_member_id, 'That roommate');
  select * into v_to from public.room_members m where m.id = p_to_member_id;

  -- One reminder decision per pair at a time, so two taps can't both pass the cooldown check.
  perform pg_advisory_xact_lock(hashtextextended(p_room_id::text || v_me.id::text || p_to_member_id::text, 0));

  if (
    select count(*) from private.payment_reminders r
    where r.sender_user_id = v_me.user_id and r.created_at > now() - interval '1 hour'
  ) >= 10 then
    perform private.fail('rate_limited', 'You sent a lot of reminders. Try again in an hour.');
  end if;

  select coalesce(sum(b.amount_centavos), 0) into v_owed
  from private.room_balances(p_room_id) b
  where b.debtor_member_id = p_to_member_id and b.creditor_member_id = v_me.id;
  if v_owed <= 0 then
    return query select 'nothing_owed'::text, null::uuid, null::timestamptz;
    return;
  end if;

  select max(r.created_at) into v_last
  from private.payment_reminders r
  where r.room_id = p_room_id and r.from_member_id = v_me.id and r.to_member_id = p_to_member_id;
  if v_last is not null and v_last > now() - interval '20 hours' then
    return query select 'cooldown'::text, null::uuid, v_last + interval '20 hours';
    return;
  end if;

  if v_to.user_id is null
    or coalesce(
      (select s.reminders_muted from private.notification_settings s where s.user_id = v_to.user_id),
      false
    )
    or not exists (select 1 from private.push_tokens t where t.user_id = v_to.user_id) then
    return query select 'unreachable'::text, null::uuid, null::timestamptz;
    return;
  end if;

  insert into private.payment_reminders (
    room_id, from_member_id, to_member_id, sender_user_id, amount_centavos
  )
  values (p_room_id, v_me.id, p_to_member_id, v_me.user_id, v_owed)
  returning id into v_id;

  return query select 'ok'::text, v_id, now() + interval '20 hours';
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Edge Function only (service_role): deliver, undo, clean up
-- ---------------------------------------------------------------------------------------------

-- Marks a fresh, unsent reminder as sent and returns what the notification needs. Returns no
-- row for anything else, so a reminder can be delivered at most once.
create function public.claim_payment_reminder(p_reminder_id uuid)
returns table (
  tokens text[], sender_name text, room_id uuid, room_name text, amount_centavos bigint
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_reminder private.payment_reminders;
  v_recipient uuid;
begin
  update private.payment_reminders r
  set dispatched_at = now()
  where r.id = p_reminder_id
    and r.dispatched_at is null
    and r.created_at > now() - interval '5 minutes'
  returning * into v_reminder;
  if not found then
    return;
  end if;

  select m.user_id into v_recipient
  from public.room_members m
  where m.id = v_reminder.to_member_id and m.status = 'active';

  return query
  select
    coalesce(
      (select array_agg(t.token order by t.updated_at desc)
       from private.push_tokens t
       where t.user_id = v_recipient
         and not coalesce(
           (select s.reminders_muted from private.notification_settings s
            where s.user_id = v_recipient),
           false
         )),
      '{}'::text[]
    ),
    (select m.display_name from public.room_members m where m.id = v_reminder.from_member_id),
    v_reminder.room_id,
    (select r.name from public.rooms r where r.id = v_reminder.room_id),
    v_reminder.amount_centavos;
end;
$$;

-- Deletes a reminder that could not be delivered, so it doesn't start the cooldown.
create function public.release_payment_reminder(p_reminder_id uuid)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  delete from private.payment_reminders r where r.id = p_reminder_id;
$$;

-- Forgets tokens that Expo reports as no longer registered (app uninstalled).
create function public.forget_push_tokens(p_tokens text[])
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  delete from private.push_tokens t where t.token = any (p_tokens);
$$;

-- ---------------------------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------------------------

revoke execute on function
  public.register_push_token(text, text),
  public.unregister_push_token(text),
  public.get_notification_settings(),
  public.set_reminders_muted(boolean),
  public.get_reminder_cooldowns(uuid),
  public.create_payment_reminder(uuid, uuid),
  public.claim_payment_reminder(uuid),
  public.release_payment_reminder(uuid),
  public.forget_push_tokens(text[])
from public, anon, authenticated;

grant execute on function
  public.register_push_token(text, text),
  public.unregister_push_token(text),
  public.get_notification_settings(),
  public.set_reminders_muted(boolean),
  public.get_reminder_cooldowns(uuid),
  public.create_payment_reminder(uuid, uuid)
to authenticated;

grant execute on function
  public.claim_payment_reminder(uuid),
  public.release_payment_reminder(uuid),
  public.forget_push_tokens(text[])
to service_role;
