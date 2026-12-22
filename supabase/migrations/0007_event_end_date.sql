-- =============================================================================
-- Rock Family Hub – 0007: multi-day events (holidays, trips)
-- Run once in the Supabase SQL editor (safe to run again).
--
-- An all-day event can now run from `date` to `end_date` inclusive. Single-day
-- events leave end_date empty, so every existing event is unchanged.
-- =============================================================================

alter table public.events add column if not exists end_date date;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'events_end_date_check') then
    alter table public.events
      add constraint events_end_date_check
      check (end_date is null or (all_day and end_date >= date));
  end if;
end $$;

-- Finding events that overlap a range looks at both ends.
create index if not exists events_end_date_idx on public.events (end_date);
