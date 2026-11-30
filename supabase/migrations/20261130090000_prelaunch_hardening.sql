-- Pre-launch hardening (audit 2026-11-30). No product rule changes.
--
-- 1. Abuse limits for a public app. Supabase has no per-user API rate limit, so one account
--    could create rooms or ledger rows without end. Limits are generous for real roommates:
--      * at most 10 new rooms per person per 24 hours
--      * at most 30 active members in a room
--      * at most 120 new expenses and 120 new payments per member per hour
--    They are BEFORE INSERT triggers, so every RPC that writes these tables gets them, and a
--    retry with the same idempotency key (which returns the saved row) is never counted.
-- 2. Voiding takes the same per-room lock as recording a payment, so a payment can't pass the
--    "no overpayment" check against an expense that is being voided at the same moment.
-- 3. New functions in `public` no longer get EXECUTE for PUBLIC/anon by default, so a future
--    migration that forgets its REVOKE does not open an endpoint to signed-out callers.

-- ---------------------------------------------------------------------------------------------
-- 1. Abuse limits
-- ---------------------------------------------------------------------------------------------

create function private.limit_room_creation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.owner_user_id is not null and (
    select count(*) from public.rooms r
    where r.owner_user_id = new.owner_user_id and r.created_at > now() - interval '24 hours'
  ) >= 10 then
    perform private.fail('rate_limited', 'You made a lot of rooms today. Try again tomorrow.');
  end if;
  return new;
end;
$$;

create trigger rooms_creation_limit
  before insert on public.rooms
  for each row execute function private.limit_room_creation();

create function private.limit_room_size()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'active' and (
    select count(*) from public.room_members m
    where m.room_id = new.room_id and m.status = 'active'
  ) >= 30 then
    perform private.fail('validation', 'This room is full (30 people).');
  end if;
  return new;
end;
$$;

create trigger room_members_size_limit
  before insert on public.room_members
  for each row execute function private.limit_room_size();

create function private.limit_ledger_writes()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_recent integer;
begin
  if tg_table_name = 'expenses' then
    select count(*) into v_recent from public.expenses e
    where e.room_id = new.room_id
      and e.created_by_member_id = new.created_by_member_id
      and e.created_at > now() - interval '1 hour';
  else
    select count(*) into v_recent from public.settlements s
    where s.room_id = new.room_id
      and s.created_by_member_id = new.created_by_member_id
      and s.created_at > now() - interval '1 hour';
  end if;
  if v_recent >= 120 then
    perform private.fail('rate_limited', 'That''s a lot of records at once. Try again later.');
  end if;
  return new;
end;
$$;

create trigger expenses_write_limit
  before insert on public.expenses
  for each row execute function private.limit_ledger_writes();

create trigger settlements_write_limit
  before insert on public.settlements
  for each row execute function private.limit_ledger_writes();

-- Serves the limits above (and the existing created_by foreign keys).
create index expenses_created_by_time_idx
  on public.expenses (room_id, created_by_member_id, created_at desc);
create index settlements_created_by_time_idx
  on public.settlements (room_id, created_by_member_id, created_at desc);
drop index public.expenses_created_by_idx;
drop index public.settlements_created_by_idx;
create index rooms_owner_created_idx on public.rooms (owner_user_id, created_at desc);
drop index public.rooms_owner_user_id_idx;

-- ---------------------------------------------------------------------------------------------
-- 2. Voiding takes the room lock
-- ---------------------------------------------------------------------------------------------

create or replace function public.void_expense(p_expense_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_room_id uuid;
  v_expense public.expenses;
  v_actor public.room_members;
begin
  select e.room_id into v_room_id from public.expenses e where e.id = p_expense_id;
  if v_room_id is null
     or not exists (
       select 1 from public.room_members m
       where m.room_id = v_room_id and m.user_id = v_uid and m.status = 'active'
     ) then
    perform private.fail('not_found', 'We couldn''t find that expense.');
  end if;
  v_actor := private.require_membership(v_room_id);
  if v_actor.role <> 'owner' then
    perform private.fail('forbidden', 'Only the room owner can void records.');
  end if;

  -- Same lock as create_settlement, taken before the record's own lock.
  perform 1 from public.rooms r where r.id = v_room_id for update;
  select * into v_expense from public.expenses e where e.id = p_expense_id for update;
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

create or replace function public.void_settlement(p_settlement_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_room_id uuid;
  v_settlement public.settlements;
  v_actor public.room_members;
begin
  select s.room_id into v_room_id from public.settlements s where s.id = p_settlement_id;
  if v_room_id is null
     or not exists (
       select 1 from public.room_members m
       where m.room_id = v_room_id and m.user_id = v_uid and m.status = 'active'
     ) then
    perform private.fail('not_found', 'We couldn''t find that payment.');
  end if;
  v_actor := private.require_membership(v_room_id);
  if v_actor.role <> 'owner' then
    perform private.fail('forbidden', 'Only the room owner can void records.');
  end if;

  perform 1 from public.rooms r where r.id = v_room_id for update;
  select * into v_settlement from public.settlements s where s.id = p_settlement_id for update;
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

-- ---------------------------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------------------------

-- The new trigger functions are helpers: nobody calls them directly.
revoke execute on function
  private.limit_room_creation(),
  private.limit_room_size(),
  private.limit_ledger_writes()
from public, anon, authenticated;

-- CREATE OR REPLACE keeps the existing grants on the void RPCs (authenticated only).

-- 3. Future functions created by this role in public: no EXECUTE for PUBLIC or anon unless a
--    migration grants it on purpose.
alter default privileges in schema public revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from anon;
