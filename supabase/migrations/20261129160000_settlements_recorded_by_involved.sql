-- Payments can only be recorded by the people in them (product decision, 2026-11-29).
-- Before this, any room member could record a payment between two other roommates.
-- Same signature, so existing grants (authenticated only) stay as they are.

create or replace function public.create_settlement(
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
  -- Only the two people in a payment can record it: the one who paid or the one who got paid.
  if v_actor.id is distinct from p_from_member_id and v_actor.id is distinct from p_to_member_id then
    perform private.fail(
      'forbidden', 'Only the person who paid or who got paid can record this payment.'
    );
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
