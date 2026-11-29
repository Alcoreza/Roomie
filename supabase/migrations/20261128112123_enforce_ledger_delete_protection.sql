-- Complete the append-only ledger invariant. The initial migration prevents edits through
-- UPDATE triggers and API roles have no DELETE grants, but a privileged database session
-- could still delete ledger history. Reuse the existing immutable-row trigger function so
-- even the table owner must preserve expenses, settlements, shares and activity events.

create trigger expenses_no_delete
  before delete on public.expenses
  for each row execute function private.forbid_change();

create trigger settlements_no_delete
  before delete on public.settlements
  for each row execute function private.forbid_change();

create trigger expense_shares_no_delete
  before delete on public.expense_shares
  for each row execute function private.forbid_change();

create trigger activity_events_no_delete
  before delete on public.activity_events
  for each row execute function private.forbid_change();
