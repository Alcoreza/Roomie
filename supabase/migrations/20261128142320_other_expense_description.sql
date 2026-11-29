-- "Other" expenses must say what they were for.
--
-- Adds expenses.description: required (2-60 characters) when category = 'other', and always
-- null for every other category. create_expense gets a new last parameter p_description
-- (default null), so callers that never record "other" expenses keep working.

alter table public.expenses
  add column description text,
  add constraint expenses_description_text_check check (
    description is null
    or (char_length(description) between 2 and 60 and description !~ '[[:cntrl:]]')
  ),
  add constraint expenses_description_required_check
    check ((category = 'other') = (description is not null));

-- Replace create_expense with a version that takes the description. Dropping first means
-- there is exactly one create_expense, so the API never picks a stale overload.
drop function public.create_expense(
  uuid, uuid, text, text, text, bigint, timestamptz, uuid[], text, text, uuid
);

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
  p_idempotency_key uuid,
  p_description text default null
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
  v_description text := case when p_category = 'other' then private.clean_text(p_description) end;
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
  if p_category = 'other' then
    if v_description is null then
      perform private.fail('validation', 'Describe what this expense was for.');
    end if;
    if char_length(v_description) < 2 then
      perform private.fail('validation', 'Use at least 2 characters for the description.');
    end if;
    if char_length(v_description) > 60 then
      perform private.fail('validation', 'Description must be 60 characters or fewer.');
    end if;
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
    paid_at, description, note, external_reference, created_by_member_id, idempotency_key
  )
  values (
    p_room_id, p_payer_member_id, p_category, v_billing, p_split_mode, p_amount_centavos,
    p_paid_at, v_description, v_note, v_reference, v_actor.id, p_idempotency_key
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

-- Postgres grants EXECUTE to PUBLIC on new functions: take it back, then allow signed-in
-- users only (the same rule as every other write RPC).
revoke execute on function public.create_expense(
  uuid, uuid, text, text, text, bigint, timestamptz, uuid[], text, text, uuid, text
) from public, anon;
grant execute on function public.create_expense(
  uuid, uuid, text, text, text, bigint, timestamptz, uuid[], text, text, uuid, text
) to authenticated;
