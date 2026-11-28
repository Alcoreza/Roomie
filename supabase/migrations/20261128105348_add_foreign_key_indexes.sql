-- Covering indexes for foreign keys flagged by the Supabase performance advisor
-- (lint 0001_unindexed_foreign_keys). No behaviour change.

create index activity_events_actor_idx on public.activity_events (room_id, actor_member_id);
create index activity_events_counterpart_idx
  on public.activity_events (room_id, counterpart_member_id);

-- (room_id, expense_id) also serves every lookup the room_id-only index did.
create index expense_shares_room_expense_idx on public.expense_shares (room_id, expense_id);
drop index public.expense_shares_room_idx;

create index expenses_created_by_idx on public.expenses (room_id, created_by_member_id);
create index expenses_voided_by_idx on public.expenses (room_id, voided_by_member_id);

create index rooms_owner_user_id_idx on public.rooms (owner_user_id);

create index settlements_from_idx on public.settlements (room_id, from_member_id);
create index settlements_to_idx on public.settlements (room_id, to_member_id);
create index settlements_created_by_idx on public.settlements (room_id, created_by_member_id);
create index settlements_voided_by_idx on public.settlements (room_id, voided_by_member_id);
