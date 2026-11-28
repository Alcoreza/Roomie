-- MyRoomie initial schema.
--
-- Security model (the app is public, so the database is the security boundary):
--   * Every table in `public` has row-level security enabled.
--   * `anon` gets nothing. `authenticated` gets SELECT only, and policies limit rows to rooms
--     the caller is an active member of. Nobody can INSERT, UPDATE or DELETE through the Data API.
--   * Every write goes through a small set of RPC functions below. They run as SECURITY DEFINER
--     with an empty search_path, check `auth.uid()` themselves, validate every input again and
--     write the ledger and the activity feed in one transaction.
--   * Join codes, join-attempt logs and helper functions live in the `private` schema, which is
--     not exposed through the Data API.
--   * Ledger rows are append-only: the only allowed change is voiding, and a trigger enforces it.
--
-- Product rules enforced here (docs/obsidian/Decisions/Decision log.md):
--   * Money is integer centavos, 1 to 100,000,000 (PHP 1,000,000.00), currency PHP only.
--   * Equal split with integer division; leftover centavos go to the payer's share.
--   * The payer must be in the split. "No split" stores one share for the payer.
--   * Meralco needs prepaid/postpaid; postpaid bills can't be "no split".
--   * A payment can't be more than the sender currently owes the receiver.
--   * Only the room owner can void expenses and payments, and make a new join code.
--   * Join codes: 6 characters from an unambiguous alphabet, last 24 hours, 6 uses.
--
-- Errors raised by the RPCs use SQLSTATE P0001 with HINT set to one of the app's
-- RepositoryErrorCode values (not_found, forbidden, validation, ...), so the client can map them.

-- ---------------------------------------------------------------------------------------------
-- Private schema
-- ---------------------------------------------------------------------------------------------

create schema if not exists private;

revoke all on schema private from public;
revoke all on schema private from anon, authenticated;
-- RLS policies call a helper in this schema, so signed-in users need USAGE on it. The schema
-- is not exposed through the Data API and its tables grant nothing, so this exposes no data.
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  created_at timestamptz not null default now(),
  constraint profiles_display_name_check check (
    char_length(display_name) between 2 and 40
    and display_name = btrim(display_name)
    and display_name !~ '[[:cntrl:]]'
  )
);

comment on table public.profiles is 'Public profile of a signed-in user. Email stays in auth.users.';

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  -- The creator. Set to null if their account is deleted; the owner role lives in room_members.
  owner_user_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint rooms_name_check check (
    char_length(name) between 2 and 60
    and name = btrim(name)
    and name !~ '[[:cntrl:]]'
  )
);

create table public.room_members (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  -- Null if the account is deleted; the display name snapshot keeps the history readable.
  user_id uuid references auth.users (id) on delete set null,
  display_name text not null,
  role text not null check (role in ('owner', 'member')),
  status text not null default 'active' check (status in ('active', 'left', 'removed')),
  joined_at timestamptz not null default now(),
  -- Lets ledger tables reference (room_id, member_id), so a record can only point at members
  -- of its own room.
  constraint room_members_room_id_id_key unique (room_id, id),
  constraint room_members_display_name_check check (
    char_length(display_name) between 2 and 40
    and display_name = btrim(display_name)
    and display_name !~ '[[:cntrl:]]'
  )
);

-- One active membership per person per room, and one active owner per room.
create unique index room_members_active_user_key
  on public.room_members (room_id, user_id)
  where status = 'active';
create unique index room_members_active_owner_key
  on public.room_members (room_id)
  where role = 'owner' and status = 'active';
-- Used by the RLS helper on every request.
create index room_members_active_by_user_idx
  on public.room_members (user_id, room_id)
  where status = 'active';

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  payer_member_id uuid not null,
  category text not null
    check (category in ('meralco', 'water', 'internet', 'groceries', 'rent', 'other')),
  meralco_billing text check (meralco_billing in ('prepaid', 'postpaid')),
  split_mode text not null check (split_mode in ('equal', 'none')),
  amount_centavos bigint not null check (amount_centavos between 1 and 100000000),
  currency text not null default 'PHP' check (currency = 'PHP'),
  paid_at timestamptz not null check (paid_at >= '2000-01-01T00:00:00Z'),
  note text check (
    note is null or (char_length(note) between 1 and 200 and note !~ '[[:cntrl:]]')
  ),
  external_reference text check (
    external_reference is null
    or (char_length(external_reference) between 1 and 64 and external_reference !~ '[[:cntrl:]]')
  ),
  status text not null default 'active' check (status in ('active', 'voided')),
  created_by_member_id uuid not null,
  created_at timestamptz not null default now(),
  voided_at timestamptz,
  voided_by_member_id uuid,
  idempotency_key uuid not null,
  constraint expenses_room_id_id_key unique (room_id, id),
  constraint expenses_idempotency_key unique (created_by_member_id, idempotency_key),
  constraint expenses_meralco_billing_required_check
    check ((category = 'meralco') = (meralco_billing is not null)),
  constraint expenses_postpaid_split_check
    check (not (meralco_billing = 'postpaid' and split_mode = 'none')),
  constraint expenses_void_check check (
    (status = 'voided') = (voided_at is not null)
    and (status = 'voided') = (voided_by_member_id is not null)
  ),
  constraint expenses_payer_fkey foreign key (room_id, payer_member_id)
    references public.room_members (room_id, id),
  constraint expenses_created_by_fkey foreign key (room_id, created_by_member_id)
    references public.room_members (room_id, id),
  constraint expenses_voided_by_fkey foreign key (room_id, voided_by_member_id)
    references public.room_members (room_id, id)
);

create index expenses_room_paid_at_idx
  on public.expenses (room_id, paid_at desc, created_at desc);
create index expenses_latest_meralco_idx
  on public.expenses (room_id, paid_at desc, created_at desc)
  where category = 'meralco' and status = 'active';
create index expenses_payer_idx on public.expenses (room_id, payer_member_id);

create table public.expense_shares (
  expense_id uuid not null,
  room_id uuid not null,
  member_id uuid not null,
  amount_centavos bigint not null check (amount_centavos >= 0),
  primary key (expense_id, member_id),
  constraint expense_shares_expense_fkey foreign key (room_id, expense_id)
    references public.expenses (room_id, id) on delete cascade,
  constraint expense_shares_member_fkey foreign key (room_id, member_id)
    references public.room_members (room_id, id)
);

create index expense_shares_room_idx on public.expense_shares (room_id);
create index expense_shares_member_idx on public.expense_shares (room_id, member_id);

create table public.settlements (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  from_member_id uuid not null,
  to_member_id uuid not null,
  amount_centavos bigint not null check (amount_centavos between 1 and 100000000),
  method text not null check (method in ('cash', 'gcash', 'maya', 'bank', 'other')),
  paid_at timestamptz not null check (paid_at >= '2000-01-01T00:00:00Z'),
  note text check (
    note is null or (char_length(note) between 1 and 200 and note !~ '[[:cntrl:]]')
  ),
  status text not null default 'active' check (status in ('active', 'voided')),
  created_by_member_id uuid not null,
  created_at timestamptz not null default now(),
  voided_at timestamptz,
  voided_by_member_id uuid,
  idempotency_key uuid not null,
  constraint settlements_idempotency_key unique (created_by_member_id, idempotency_key),
  constraint settlements_different_members_check check (from_member_id <> to_member_id),
  constraint settlements_void_check check (
    (status = 'voided') = (voided_at is not null)
    and (status = 'voided') = (voided_by_member_id is not null)
  ),
  constraint settlements_from_fkey foreign key (room_id, from_member_id)
    references public.room_members (room_id, id),
  constraint settlements_to_fkey foreign key (room_id, to_member_id)
    references public.room_members (room_id, id),
  constraint settlements_created_by_fkey foreign key (room_id, created_by_member_id)
    references public.room_members (room_id, id),
  constraint settlements_voided_by_fkey foreign key (room_id, voided_by_member_id)
    references public.room_members (room_id, id)
);

create index settlements_room_paid_at_idx
  on public.settlements (room_id, paid_at desc, created_at desc);

create table public.activity_events (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  actor_member_id uuid not null,
  type text not null check (type in (
    'room_created', 'member_joined', 'expense_created', 'expense_voided',
    'settlement_recorded', 'settlement_voided', 'invite_regenerated'
  )),
  entity_id uuid not null,
  -- Safe, non-sensitive snapshot for the feed (ActivityEvent.metadata in the app).
  amount_centavos bigint check (amount_centavos is null or amount_centavos > 0),
  category text
    check (category in ('meralco', 'water', 'internet', 'groceries', 'rent', 'other')),
  counterpart_member_id uuid,
  created_at timestamptz not null default now(),
  constraint activity_events_actor_fkey foreign key (room_id, actor_member_id)
    references public.room_members (room_id, id),
  constraint activity_events_counterpart_fkey foreign key (room_id, counterpart_member_id)
    references public.room_members (room_id, id)
);

create index activity_events_room_created_at_idx
  on public.activity_events (room_id, created_at desc);

-- Join codes. Kept in plain text because every member can see and share the room's code
-- (Invites screen). They are protected by not being exposed, by expiry and use limits, and by
-- the attempt limit on lookups below.
create table private.room_invites (
  room_id uuid primary key references public.rooms (id) on delete cascade,
  code text not null unique check (code ~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$'),
  expires_at timestamptz not null,
  max_uses integer not null check (max_uses between 1 and 50),
  use_count integer not null default 0,
  created_at timestamptz not null default now(),
  constraint room_invites_use_count_check check (use_count between 0 and max_uses)
);

-- Failed join-code lookups, used to stop people guessing codes.
create table private.invite_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  attempted_at timestamptz not null default now()
);

create index invite_attempts_user_time_idx on private.invite_attempts (user_id, attempted_at);

-- ---------------------------------------------------------------------------------------------
-- Private helpers
-- ---------------------------------------------------------------------------------------------

-- Raises an error the app can map to a RepositoryErrorCode.
create function private.fail(p_code text, p_message text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  raise exception using errcode = 'P0001', message = p_message, hint = p_code;
end;
$$;

-- The signed-in, non-anonymous caller, or an error.
create function private.require_user()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    perform private.fail('forbidden', 'Please sign in again.');
  end if;
  return v_uid;
end;
$$;

-- Removes control characters, collapses whitespace and trims. Empty becomes null.
create function private.clean_text(p_value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(
    btrim(regexp_replace(regexp_replace(p_value, '[[:cntrl:]]', ' ', 'g'), '\s+', ' ', 'g')),
    ''
  );
$$;

-- Rooms the caller is an active member of. Used by every RLS policy.
create function private.my_room_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.room_id
  from public.room_members m
  where m.user_id = (select auth.uid())
    and m.status = 'active';
$$;

-- The caller's active membership in a room, or an error that looks the same as "no such room"
-- so room IDs can't be probed.
create function private.require_membership(p_room_id uuid)
returns public.room_members
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_member public.room_members;
begin
  select * into v_member
  from public.room_members m
  where m.room_id = p_room_id and m.user_id = v_uid and m.status = 'active';
  if not found then
    perform private.fail('not_found', 'We couldn''t find that room.');
  end if;
  return v_member;
end;
$$;

-- An active member of the room, or a validation error.
create function private.require_active_member(p_room_id uuid, p_member_id uuid, p_label text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_member_id is null or not exists (
    select 1 from public.room_members m
    where m.id = p_member_id and m.room_id = p_room_id and m.status = 'active'
  ) then
    perform private.fail('validation', p_label || ' is not an active member.');
  end if;
end;
$$;

create function private.validate_amount(p_amount bigint)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_amount is null or p_amount < 1 or p_amount > 100000000 then
    perform private.fail('validation', 'That amount is not allowed.');
  end if;
end;
$$;

create function private.validate_paid_at(p_paid_at timestamptz)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if p_paid_at is null or p_paid_at > now() + interval '5 minutes' then
    perform private.fail('validation', 'The payment time can''t be in the future.');
  end if;
  if p_paid_at < '2000-01-01T00:00:00Z' then
    perform private.fail('validation', 'That payment date is too far in the past.');
  end if;
end;
$$;

-- Random 6-character code from the unambiguous alphabet, using rejection sampling over
-- gen_random_uuid() bytes (cryptographically random) so every character is equally likely.
create function private.new_join_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_code text := '';
  v_bytes bytea;
  v_byte integer;
  i integer;
begin
  while char_length(v_code) < 6 loop
    v_bytes := uuid_send(gen_random_uuid());
    for i in 0..15 loop
      -- Bytes 6 and 8 carry the UUID version and variant bits, so skip them.
      continue when i in (6, 8);
      v_byte := get_byte(v_bytes, i);
      -- 248 = 8 * 31: dropping 248..255 removes modulo bias.
      continue when v_byte >= 248;
      v_code := v_code || substr(v_alphabet, (v_byte % 31) + 1, 1);
      exit when char_length(v_code) = 6;
    end loop;
  end loop;
  return v_code;
end;
$$;

-- Replaces the room's join code with a fresh one: 24 hours, 6 uses.
create function private.issue_invite(p_room_id uuid)
returns private.room_invites
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_invite private.room_invites;
  v_tries integer := 0;
begin
  loop
    begin
      insert into private.room_invites as ri (room_id, code, expires_at, max_uses, use_count)
      values (p_room_id, private.new_join_code(), now() + interval '24 hours', 6, 0)
      on conflict (room_id) do update
        set code = excluded.code,
            expires_at = excluded.expires_at,
            max_uses = excluded.max_uses,
            use_count = 0,
            created_at = now()
      returning * into v_invite;
      return v_invite;
    exception when unique_violation then
      -- The random code collided with another room's code. Try again.
      v_tries := v_tries + 1;
      if v_tries >= 5 then
        raise;
      end if;
    end;
  end loop;
end;
$$;

-- Pairwise balances from active records, netted per pair. Same rules as
-- src/domain/calculateBalances.ts. No authorization check: callers must check membership.
create function private.room_balances(p_room_id uuid)
returns table (debtor_member_id uuid, creditor_member_id uuid, amount_centavos bigint)
language sql
stable
security definer
set search_path = ''
as $$
  with debts as (
    select s.member_id as debtor, e.payer_member_id as creditor, s.amount_centavos as amount
    from public.expense_shares s
    join public.expenses e on e.id = s.expense_id
    where e.room_id = p_room_id
      and s.room_id = p_room_id
      and e.status = 'active'
      and s.member_id <> e.payer_member_id
    union all
    -- Paying someone reduces your debt to them, the same as them owing you.
    select st.to_member_id, st.from_member_id, st.amount_centavos
    from public.settlements st
    where st.room_id = p_room_id and st.status = 'active'
  ),
  net as (
    select
      least(debtor, creditor) as low,
      greatest(debtor, creditor) as high,
      sum(case when debtor < creditor then amount else -amount end)::bigint as amount
    from debts
    group by 1, 2
  )
  select
    case when amount > 0 then low else high end,
    case when amount > 0 then high else low end,
    abs(amount)
  from net
  where amount <> 0
  order by 3 desc, 1, 2;
$$;

-- Failed join-code lookups allowed per person in the window below.
create function private.check_invite_rate_limit(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select count(*) < 8
  from private.invite_attempts a
  where a.user_id = p_user_id and a.attempted_at > now() - interval '15 minutes';
$$;

create function private.record_invite_failure(p_user_id uuid)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  delete from private.invite_attempts
  where user_id = p_user_id and attempted_at < now() - interval '1 day';
  insert into private.invite_attempts (user_id) values (p_user_id);
$$;

-- Normalises and checks a join code. Returns 'ok' and the room, or a status explaining why not.
-- Records failed lookups. Never raises for a bad code, so the failure record is kept.
-- With p_for_update the invite row stays locked until the caller's transaction ends.
create function private.lookup_invite(p_user_id uuid, p_code text, p_for_update boolean)
returns table (status text, invite_room_id uuid)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_code text := left(regexp_replace(upper(coalesce(p_code, '')), '[^A-Z0-9]', '', 'g'), 10);
  v_invite private.room_invites;
begin
  if not private.check_invite_rate_limit(p_user_id) then
    return query select 'rate_limited'::text, null::uuid;
    return;
  end if;

  if p_for_update then
    select * into v_invite from private.room_invites ri where ri.code = v_code for update;
  else
    select * into v_invite from private.room_invites ri where ri.code = v_code;
  end if;

  if v_invite.room_id is null then
    perform private.record_invite_failure(p_user_id);
    return query select 'invalid_code'::text, null::uuid;
  elsif v_invite.expires_at < now() then
    perform private.record_invite_failure(p_user_id);
    return query select 'expired_code'::text, null::uuid;
  elsif v_invite.use_count >= v_invite.max_uses then
    perform private.record_invite_failure(p_user_id);
    return query select 'used_up'::text, null::uuid;
  else
    return query select 'ok'::text, v_invite.room_id;
  end if;
end;
$$;

create function private.record_activity(
  p_room_id uuid,
  p_actor_member_id uuid,
  p_type text,
  p_entity_id uuid,
  p_amount_centavos bigint default null,
  p_category text default null,
  p_counterpart_member_id uuid default null
)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  insert into public.activity_events
    (room_id, actor_member_id, type, entity_id, amount_centavos, category, counterpart_member_id)
  values
    (p_room_id, p_actor_member_id, p_type, p_entity_id, p_amount_centavos, p_category,
     p_counterpart_member_id);
$$;

-- ---------------------------------------------------------------------------------------------
-- Integrity triggers
-- ---------------------------------------------------------------------------------------------

-- Ledger rows are append-only. The only allowed change is active -> voided.
create function private.enforce_ledger_append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_void_fields constant text[] := array['status', 'voided_at', 'voided_by_member_id'];
begin
  if old.status = 'voided' then
    raise exception 'Voided records can''t be changed.' using errcode = 'P0001', hint = 'validation';
  end if;
  if (to_jsonb(new) - v_void_fields) is distinct from (to_jsonb(old) - v_void_fields)
     or new.status <> 'voided' then
    raise exception 'Records can only be voided, not edited.' using errcode = 'P0001', hint = 'validation';
  end if;
  return new;
end;
$$;

create trigger expenses_append_only
  before update on public.expenses
  for each row execute function private.enforce_ledger_append_only();

create trigger settlements_append_only
  before update on public.settlements
  for each row execute function private.enforce_ledger_append_only();

create function private.forbid_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '% rows can''t be changed.', tg_table_name using errcode = 'P0001', hint = 'validation';
end;
$$;

create trigger expense_shares_immutable
  before update on public.expense_shares
  for each row execute function private.forbid_change();

create trigger activity_events_immutable
  before update on public.activity_events
  for each row execute function private.forbid_change();

-- At commit, an expense's shares must add up to its amount and include the payer.
create function private.check_expense_shares()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_total bigint;
  v_has_payer boolean;
begin
  select coalesce(sum(s.amount_centavos), 0), bool_or(s.member_id = new.payer_member_id)
    into v_total, v_has_payer
  from public.expense_shares s
  where s.expense_id = new.id;

  if v_total <> new.amount_centavos or not coalesce(v_has_payer, false) then
    raise exception 'Expense shares must add up to the amount and include the payer.'
      using errcode = 'P0001', hint = 'validation';
  end if;
  return null;
end;
$$;

create constraint trigger expenses_shares_balance
  after insert on public.expenses
  deferrable initially deferred
  for each row execute function private.check_expense_shares();

-- Creates the profile when someone signs up. display_name comes from sign-up metadata, which
-- the user controls, so it is only used as a display name (never for authorization).
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(left(private.clean_text(new.raw_user_meta_data ->> 'display_name'), 40));
begin
  if v_name is null or char_length(v_name) < 2 then
    v_name := btrim(left(private.clean_text(split_part(coalesce(new.email, ''), '@', 1)), 40));
  end if;
  if v_name is null or char_length(v_name) < 2 then
    v_name := 'Roommate';
  end if;
  insert into public.profiles (id, display_name) values (new.id, v_name);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------------------------
-- Row-level security: read-only, room members only
-- ---------------------------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_shares enable row level security;
alter table public.settlements enable row level security;
alter table public.activity_events enable row level security;
alter table private.room_invites enable row level security;
alter table private.invite_attempts enable row level security;

create policy "Users can read their own profile"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()));

create policy "Members can read their rooms"
  on public.rooms for select
  to authenticated
  using (id in (select private.my_room_ids()));

create policy "Members can read their rooms' members"
  on public.room_members for select
  to authenticated
  using (room_id in (select private.my_room_ids()));

create policy "Members can read their rooms' expenses"
  on public.expenses for select
  to authenticated
  using (room_id in (select private.my_room_ids()));

create policy "Members can read their rooms' expense shares"
  on public.expense_shares for select
  to authenticated
  using (room_id in (select private.my_room_ids()));

create policy "Members can read their rooms' settlements"
  on public.settlements for select
  to authenticated
  using (room_id in (select private.my_room_ids()));

create policy "Members can read their rooms' activity"
  on public.activity_events for select
  to authenticated
  using (room_id in (select private.my_room_ids()));

-- No policies on private tables: with RLS on and no grants, nobody but the owner reads them.

-- ---------------------------------------------------------------------------------------------
-- RPC functions (the only way to write)
-- ---------------------------------------------------------------------------------------------

create function public.create_room(p_name text)
returns public.rooms
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_name text := private.clean_text(p_name);
  v_display_name text;
  v_room public.rooms;
  v_member_id uuid;
begin
  if v_name is null or char_length(v_name) not between 2 and 60 then
    perform private.fail('validation', 'Room name must be 2–60 characters.');
  end if;

  select p.display_name into v_display_name from public.profiles p where p.id = v_uid;
  if v_display_name is null then
    perform private.fail('forbidden', 'Please sign in again.');
  end if;

  insert into public.rooms (name, owner_user_id) values (v_name, v_uid) returning * into v_room;

  insert into public.room_members (room_id, user_id, display_name, role)
  values (v_room.id, v_uid, v_display_name, 'owner')
  returning id into v_member_id;

  perform private.issue_invite(v_room.id);
  perform private.record_activity(v_room.id, v_member_id, 'room_created', v_room.id);
  return v_room;
end;
$$;

-- Lets someone check a join code before joining. status is one of: ok, invalid_code,
-- expired_code, used_up, rate_limited. Room details are only filled in when status is ok.
create function public.preview_invite(p_code text)
returns table (
  status text,
  room_id uuid,
  room_name text,
  active_member_count integer,
  already_member boolean
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_status text;
  v_room_id uuid;
begin
  select l.status, l.invite_room_id into v_status, v_room_id
  from private.lookup_invite(v_uid, p_code, false) l;

  if v_status <> 'ok' then
    return query select v_status, null::uuid, null::text, null::integer, null::boolean;
    return;
  end if;

  return query
  select
    'ok'::text,
    r.id,
    r.name,
    (select count(*)::integer from public.room_members m
      where m.room_id = r.id and m.status = 'active'),
    exists (select 1 from public.room_members m
      where m.room_id = r.id and m.user_id = v_uid and m.status = 'active')
  from public.rooms r
  where r.id = v_room_id;
end;
$$;

-- Joins the room for a join code. Same statuses as preview_invite. Joining a room you are
-- already in returns the room without using up the code.
create function public.join_room(p_code text)
returns table (
  status text,
  room_id uuid,
  room_name text,
  owner_user_id uuid,
  created_at timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_status text;
  v_room_id uuid;
  v_display_name text;
  v_member_id uuid;
begin
  select l.status, l.invite_room_id into v_status, v_room_id
  from private.lookup_invite(v_uid, p_code, true) l;

  if v_status <> 'ok' then
    return query select v_status, null::uuid, null::text, null::uuid, null::timestamptz;
    return;
  end if;

  if not exists (
    select 1 from public.room_members m
    where m.room_id = v_room_id and m.user_id = v_uid and m.status = 'active'
  ) then
    select p.display_name into v_display_name from public.profiles p where p.id = v_uid;
    if v_display_name is null then
      perform private.fail('forbidden', 'Please sign in again.');
    end if;

    update private.room_invites ri
      set use_count = ri.use_count + 1
      where ri.room_id = v_room_id;

    insert into public.room_members (room_id, user_id, display_name, role)
    values (v_room_id, v_uid, v_display_name, 'member')
    returning id into v_member_id;

    perform private.record_activity(v_room_id, v_member_id, 'member_joined', v_member_id);
  end if;

  return query
  select 'ok'::text, r.id, r.name, r.owner_user_id, r.created_at
  from public.rooms r
  where r.id = v_room_id;
end;
$$;

-- The room's current join code. Any active member can see and share it.
create function public.get_room_invite(p_room_id uuid)
returns table (
  room_id uuid,
  code text,
  expires_at timestamptz,
  max_uses integer,
  use_count integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_membership(p_room_id);
  return query
  select ri.room_id, ri.code, ri.expires_at, ri.max_uses, ri.use_count
  from private.room_invites ri
  where ri.room_id = p_room_id;
  if not found then
    perform private.fail('not_found', 'This room has no invite yet.');
  end if;
end;
$$;

-- Replaces the join code. Room owner only. The old code stops working right away.
create function public.regenerate_room_invite(p_room_id uuid)
returns table (
  room_id uuid,
  code text,
  expires_at timestamptz,
  max_uses integer,
  use_count integer
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor public.room_members := private.require_membership(p_room_id);
  v_invite private.room_invites;
begin
  if v_actor.role <> 'owner' then
    perform private.fail('forbidden', 'Only the room owner can make a new code.');
  end if;
  v_invite := private.issue_invite(p_room_id);
  perform private.record_activity(p_room_id, v_actor.id, 'invite_regenerated', p_room_id);
  return query
  select v_invite.room_id, v_invite.code, v_invite.expires_at, v_invite.max_uses,
         v_invite.use_count;
end;
$$;

create function public.create_expense(
  p_room_id uuid,
  p_payer_member_id uuid,
  p_category text,
  p_meralco_billing text,
  p_split_mode text,
  p_amount_centavos bigint,
  p_paid_at timestamptz,
  p_participant_member_ids uuid[],
  p_note text,
  p_external_reference text,
  p_idempotency_key uuid
)
returns public.expenses
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor public.room_members := private.require_membership(p_room_id);
  v_expense public.expenses;
  v_participants uuid[];
  v_count integer;
  v_base bigint;
  v_remainder bigint;
  v_billing text := case when p_category = 'meralco' then p_meralco_billing end;
  v_note text := private.clean_text(p_note);
  v_reference text := private.clean_text(p_external_reference);
  v_member uuid;
begin
  if p_idempotency_key is null then
    perform private.fail('validation', 'Missing request key.');
  end if;

  -- A retry of the same request returns the expense that was already saved.
  select * into v_expense
  from public.expenses e
  where e.created_by_member_id = v_actor.id and e.idempotency_key = p_idempotency_key;
  if found then
    return v_expense;
  end if;

  if p_category is null
     or p_category not in ('meralco', 'water', 'internet', 'groceries', 'rent', 'other') then
    perform private.fail('validation', 'Choose a category.');
  end if;
  if p_split_mode is null or p_split_mode not in ('equal', 'none') then
    perform private.fail('validation', 'Choose how to split it.');
  end if;
  if p_category = 'meralco'
     and (v_billing is null or v_billing not in ('prepaid', 'postpaid')) then
    perform private.fail('validation', 'Choose prepaid or postpaid.');
  end if;
  if v_billing = 'postpaid' and p_split_mode = 'none' then
    perform private.fail('validation', 'Postpaid bills are split between roommates.');
  end if;
  perform private.validate_amount(p_amount_centavos);
  perform private.validate_paid_at(p_paid_at);
  if char_length(v_note) > 200 then
    perform private.fail('validation', 'Note must be 200 characters or fewer.');
  end if;
  if char_length(v_reference) > 64 then
    perform private.fail('validation', 'Reference must be 64 characters or fewer.');
  end if;
  perform private.require_active_member(p_room_id, p_payer_member_id, 'The payer');

  if p_split_mode = 'none' then
    v_participants := array[p_payer_member_id];
  else
    v_participants := coalesce(p_participant_member_ids, array[]::uuid[]);
    v_count := cardinality(v_participants);
    if v_count = 0 then
      perform private.fail('validation', 'Choose at least one person to split with.');
    end if;
    if v_count > 100 then
      perform private.fail('validation', 'Too many people in the split.');
    end if;
    if (select count(distinct x) from unnest(v_participants) x) <> v_count
       or array_position(v_participants, null) is not null then
      perform private.fail('validation', 'A person can only be in the split once.');
    end if;
    if not (p_payer_member_id = any (v_participants)) then
      perform private.fail('validation', 'The payer must be included in the split.');
    end if;
    foreach v_member in array v_participants loop
      perform private.require_active_member(p_room_id, v_member, 'Everyone in the split');
    end loop;
  end if;

  v_count := cardinality(v_participants);
  v_base := p_amount_centavos / v_count;
  v_remainder := p_amount_centavos - v_base * v_count;

  insert into public.expenses (
    room_id, payer_member_id, category, meralco_billing, split_mode, amount_centavos,
    paid_at, note, external_reference, created_by_member_id, idempotency_key
  )
  values (
    p_room_id, p_payer_member_id, p_category, v_billing, p_split_mode, p_amount_centavos,
    p_paid_at, v_note, v_reference, v_actor.id, p_idempotency_key
  )
  returning * into v_expense;

  -- Leftover centavos go to the payer so nobody else is charged extra.
  insert into public.expense_shares (expense_id, room_id, member_id, amount_centavos)
  select v_expense.id, p_room_id, x,
         case when x = p_payer_member_id then v_base + v_remainder else v_base end
  from unnest(v_participants) x;

  perform private.record_activity(
    p_room_id, v_actor.id, 'expense_created', v_expense.id, v_expense.amount_centavos,
    v_expense.category
  );
  return v_expense;
end;
$$;

-- Room owner only.
create function public.void_expense(p_expense_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_expense public.expenses;
  v_actor public.room_members;
begin
  select * into v_expense from public.expenses e where e.id = p_expense_id for update;
  if not found
     or not exists (
       select 1 from public.room_members m
       where m.room_id = v_expense.room_id and m.user_id = v_uid and m.status = 'active'
     ) then
    perform private.fail('not_found', 'We couldn''t find that expense.');
  end if;
  v_actor := private.require_membership(v_expense.room_id);
  if v_actor.role <> 'owner' then
    perform private.fail('forbidden', 'Only the room owner can void records.');
  end if;
  if v_expense.status = 'voided' then
    return;
  end if;

  update public.expenses
    set status = 'voided', voided_at = now(), voided_by_member_id = v_actor.id
    where id = p_expense_id;

  perform private.record_activity(
    v_expense.room_id, v_actor.id, 'expense_voided', v_expense.id, v_expense.amount_centavos,
    v_expense.category
  );
end;
$$;

create function public.create_settlement(
  p_room_id uuid,
  p_from_member_id uuid,
  p_to_member_id uuid,
  p_amount_centavos bigint,
  p_method text,
  p_paid_at timestamptz,
  p_note text,
  p_idempotency_key uuid
)
returns public.settlements
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor public.room_members := private.require_membership(p_room_id);
  v_settlement public.settlements;
  v_note text := private.clean_text(p_note);
  v_owed bigint;
begin
  if p_idempotency_key is null then
    perform private.fail('validation', 'Missing request key.');
  end if;

  select * into v_settlement
  from public.settlements s
  where s.created_by_member_id = v_actor.id and s.idempotency_key = p_idempotency_key;
  if found then
    return v_settlement;
  end if;

  -- One ledger write per room at a time, so two payments can't both pass the "owed" check.
  perform 1 from public.rooms r where r.id = p_room_id for update;

  perform private.validate_amount(p_amount_centavos);
  perform private.validate_paid_at(p_paid_at);
  if p_method is null or p_method not in ('cash', 'gcash', 'maya', 'bank', 'other') then
    perform private.fail('validation', 'Choose how it was paid.');
  end if;
  if char_length(v_note) > 200 then
    perform private.fail('validation', 'Note must be 200 characters or fewer.');
  end if;
  if p_from_member_id is not distinct from p_to_member_id then
    perform private.fail('validation', 'The sender and receiver must be different.');
  end if;
  perform private.require_active_member(p_room_id, p_from_member_id, 'The sender');
  perform private.require_active_member(p_room_id, p_to_member_id, 'The receiver');

  select coalesce(sum(b.amount_centavos), 0) into v_owed
  from private.room_balances(p_room_id) b
  where b.debtor_member_id = p_from_member_id and b.creditor_member_id = p_to_member_id;

  if p_amount_centavos > v_owed then
    if v_owed = 0 then
      perform private.fail('validation', 'Nothing is owed between these two right now.');
    else
      perform private.fail('validation', 'A payment can''t be more than what is currently owed.');
    end if;
  end if;

  insert into public.settlements (
    room_id, from_member_id, to_member_id, amount_centavos, method, paid_at, note,
    created_by_member_id, idempotency_key
  )
  values (
    p_room_id, p_from_member_id, p_to_member_id, p_amount_centavos, p_method, p_paid_at,
    v_note, v_actor.id, p_idempotency_key
  )
  returning * into v_settlement;

  perform private.record_activity(
    p_room_id, v_actor.id, 'settlement_recorded', v_settlement.id,
    v_settlement.amount_centavos, null, v_settlement.to_member_id
  );
  return v_settlement;
end;
$$;

-- Room owner only.
create function public.void_settlement(p_settlement_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_settlement public.settlements;
  v_actor public.room_members;
begin
  select * into v_settlement from public.settlements s where s.id = p_settlement_id for update;
  if not found
     or not exists (
       select 1 from public.room_members m
       where m.room_id = v_settlement.room_id and m.user_id = v_uid and m.status = 'active'
     ) then
    perform private.fail('not_found', 'We couldn''t find that payment.');
  end if;
  v_actor := private.require_membership(v_settlement.room_id);
  if v_actor.role <> 'owner' then
    perform private.fail('forbidden', 'Only the room owner can void records.');
  end if;
  if v_settlement.status = 'voided' then
    return;
  end if;

  update public.settlements
    set status = 'voided', voided_at = now(), voided_by_member_id = v_actor.id
    where id = p_settlement_id;

  perform private.record_activity(
    v_settlement.room_id, v_actor.id, 'settlement_voided', v_settlement.id,
    v_settlement.amount_centavos, null, v_settlement.to_member_id
  );
end;
$$;

-- Who owes whom in a room. Members only.
create function public.get_room_balances(p_room_id uuid)
returns table (debtor_member_id uuid, creditor_member_id uuid, amount_centavos bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_membership(p_room_id);
  return query select * from private.room_balances(p_room_id);
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Privileges. Nothing is granted by default: every grant below is deliberate.
-- ---------------------------------------------------------------------------------------------

-- Tables: read-only for signed-in users (rows limited by RLS), nothing for anon.
revoke all on table
  public.profiles, public.rooms, public.room_members, public.expenses, public.expense_shares,
  public.settlements, public.activity_events
from public, anon, authenticated;

grant select on table
  public.profiles, public.rooms, public.room_members, public.expenses, public.expense_shares,
  public.settlements, public.activity_events
to authenticated;

revoke all on all tables in schema private from public, anon, authenticated;
revoke all on all sequences in schema private from public, anon, authenticated;

-- Functions: Postgres grants EXECUTE to PUBLIC by default, so revoke it everywhere first.
revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on function
  public.create_room(text),
  public.preview_invite(text),
  public.join_room(text),
  public.get_room_invite(uuid),
  public.regenerate_room_invite(uuid),
  public.create_expense(uuid, uuid, text, text, text, bigint, timestamptz, uuid[], text, text, uuid),
  public.void_expense(uuid),
  public.create_settlement(uuid, uuid, uuid, bigint, text, timestamptz, text, uuid),
  public.void_settlement(uuid),
  public.get_room_balances(uuid)
from public, anon;

-- The RLS helper must be callable by signed-in users because policies run as the caller.
-- It only returns the caller's own room IDs.
grant execute on function private.my_room_ids() to authenticated;

grant execute on function
  public.create_room(text),
  public.preview_invite(text),
  public.join_room(text),
  public.get_room_invite(uuid),
  public.regenerate_room_invite(uuid),
  public.create_expense(uuid, uuid, text, text, text, bigint, timestamptz, uuid[], text, text, uuid),
  public.void_expense(uuid),
  public.create_settlement(uuid, uuid, uuid, bigint, text, timestamptz, text, uuid),
  public.void_settlement(uuid),
  public.get_room_balances(uuid)
to authenticated;
