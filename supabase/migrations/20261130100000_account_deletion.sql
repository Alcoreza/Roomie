-- Account deletion (required by Google Play and the App Store). Product decision 2026-11-30:
--   * Rooms and their ledgers stay, so the remaining roommates' balances stay correct.
--   * The person's memberships become "left" and their name becomes "Former roommate" in
--     every room, including rooms they had already left.
--   * A room they owned passes to the longest-standing remaining active member. A room with
--     nobody left keeps its records and has no owner.
--   * Their push tokens, notification setting and the reminders they sent are deleted.
--
-- The `delete-account` Edge Function calls prepare_account_deletion() as the caller, then
-- deletes the sign-in account with the secret key. Deleting auth.users also removes the
-- profile, join-code attempts and sessions (on delete cascade) and clears room_members.user_id
-- and rooms.owner_user_id (on delete set null). The function is safe to run twice.

create function public.prepare_account_deletion()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_member public.room_members;
  v_successor public.room_members;
begin
  for v_member in
    select * from public.room_members m
    where m.user_id = v_uid and m.status = 'active'
    order by m.room_id
  loop
    -- Same per-room lock as recording or voiding a payment.
    perform 1 from public.rooms r where r.id = v_member.room_id for update;

    update public.room_members
      set status = 'left', role = 'member'
      where id = v_member.id;

    if v_member.role = 'owner' then
      select * into v_successor
      from public.room_members m
      where m.room_id = v_member.room_id and m.status = 'active'
      order by m.joined_at, m.id
      limit 1
      for update;
      if found then
        update public.room_members set role = 'owner' where id = v_successor.id;
        update public.rooms set owner_user_id = v_successor.user_id where id = v_member.room_id;
      else
        update public.rooms set owner_user_id = null where id = v_member.room_id;
      end if;
    end if;
  end loop;

  update public.room_members
    set display_name = 'Former roommate'
    where user_id = v_uid and display_name <> 'Former roommate';

  delete from private.push_tokens t where t.user_id = v_uid;
  delete from private.notification_settings s where s.user_id = v_uid;
  delete from private.payment_reminders r where r.sender_user_id = v_uid;
end;
$$;

revoke execute on function public.prepare_account_deletion() from public, anon;
grant execute on function public.prepare_account_deletion() to authenticated;
