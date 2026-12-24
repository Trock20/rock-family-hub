-- =============================================================================
-- Rock Family Hub – 0008: special dates (birthdays, anniversaries, other)
-- Run once in the Supabase SQL editor (safe to run again).
--
-- Special dates aren't events: they have no person or time, and most repeat
-- every year. Victorian public holidays are worked out by the app, not stored.
-- =============================================================================

create table if not exists public.special_dates (
  id              uuid primary key default gen_random_uuid(),
  kind            text not null check (kind in ('birthday', 'anniversary', 'other')),
  name            text not null check (char_length(btrim(name)) between 1 and 120),
  month           smallint not null check (month between 1 and 12),
  day             smallint not null check (day between 1 and 31),
  -- Year born / year it started for yearly dates (optional); the year it
  -- happens for a one-off date (required then).
  year            smallint check (year between 1900 and 2200),
  repeats_yearly  boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint special_dates_real_day check (
    day <= case when month = 2 then 29 when month in (4, 6, 9, 11) then 30 else 31 end
  ),
  constraint special_dates_once_has_year check (repeats_yearly or year is not null)
);

create index if not exists special_dates_month_day_idx on public.special_dates (month, day);

drop trigger if exists set_updated_at on public.special_dates;
create trigger set_updated_at before update on public.special_dates
  for each row execute function public.set_updated_at();

-- Same rules as every other table: only the signed-in household account.
alter table public.special_dates enable row level security;
revoke all on table public.special_dates from anon;
grant select, insert, update, delete on table public.special_dates to authenticated;
drop policy if exists "Household can read and write" on public.special_dates;
create policy "Household can read and write" on public.special_dates
  for all to authenticated using (true) with check (true);

-- Live updates between devices.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'special_dates'
  ) then
    alter publication supabase_realtime add table public.special_dates;
  end if;
end $$;
