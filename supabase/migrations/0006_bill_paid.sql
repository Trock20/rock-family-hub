-- =============================================================================
-- Rock Family Hub – 0006: exact "Mark paid" / "Undo" for bills
-- Run once in the Supabase SQL editor (safe to run again).
--
-- paid_for: the due date that was just paid, so Undo can put it back exactly.
-- due_day:  the day of the month a monthly / quarterly / yearly bill is due,
--           so a bill on the 31st goes back to the 31st after a short month.
-- =============================================================================

alter table public.bills add column if not exists paid_for date;
alter table public.bills add column if not exists due_day smallint;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'bills_due_day_check') then
    alter table public.bills
      add constraint bills_due_day_check check (due_day between 1 and 31);
  end if;
end $$;

update public.bills
set due_day = extract(day from due_date)::smallint
where due_day is null;
