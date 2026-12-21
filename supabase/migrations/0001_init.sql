-- =============================================================================
-- Rock Family Hub: initial schema (v1)
--
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- Safe to re-run: every statement checks before it creates.
--
-- Creates the tables for every v1 feature (events, shopping, meals, chores,
-- bills). Only a signed-in user (the one shared household account) can read
-- or write anything. Realtime is switched on for events.
--
-- Dates are plain calendar dates and times are wall-clock times in
-- Australia/Melbourne; the app does the timezone work.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- "who" values (keys from SPEC.md). A domain keeps the list in one place:
-- to add a person later, alter this domain's check constraint.
-- -----------------------------------------------------------------------------
do $$
begin
  create domain public.who_key as text
    check (value in ('tom', 'laura', 'zoe', 'tom_zoe', 'laura_zoe', 'family'));
exception
  when duplicate_object then null;
end $$;

-- Keeps updated_at current on every update.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- events: the family calendar
-- -----------------------------------------------------------------------------
create table if not exists public.events (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(btrim(title)) between 1 and 200),
  date        date not null,
  all_day     boolean not null default false,
  start_time  time,
  end_time    time,
  who         public.who_key not null default 'family',
  notes       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  -- Either all-day (no times) or timed (has a start time).
  constraint events_all_day_or_timed check (
    (all_day and start_time is null and end_time is null)
    or (not all_day and start_time is not null)
  ),
  constraint events_end_after_start check (end_time is null or end_time >= start_time)
);

create index if not exists events_date_idx on public.events (date);

-- -----------------------------------------------------------------------------
-- shopping_items: the shared shopping list
-- -----------------------------------------------------------------------------
create table if not exists public.shopping_items (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 120),
  done        boolean not null default false,          -- ticked into "Got it"
  done_at     timestamptz,
  source      text not null default 'manual' check (source in ('manual', 'quick', 'meal')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists shopping_items_done_idx on public.shopping_items (done, created_at desc);

-- -----------------------------------------------------------------------------
-- meals: one dinner per day
-- -----------------------------------------------------------------------------
create table if not exists public.meals (
  id          uuid primary key default gen_random_uuid(),
  date        date not null unique,
  name        text not null check (char_length(btrim(name)) between 1 and 120),
  notes       text,                                    -- e.g. "Out for dinner"
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- meal_ingredients: optional ingredients per meal
-- -----------------------------------------------------------------------------
create table if not exists public.meal_ingredients (
  id          uuid primary key default gen_random_uuid(),
  meal_id     uuid not null references public.meals (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 1 and 120),
  position    integer not null default 0,
  created_at  timestamptz not null default now()
);

create index if not exists meal_ingredients_meal_idx on public.meal_ingredients (meal_id, position);

-- -----------------------------------------------------------------------------
-- chores: scheduled (daily / weekly / fortnightly) and one-off
--
-- days_of_week uses ISO numbering: 1 = Monday ... 7 = Sunday.
-- anchor_date is the first due date; fortnightly chores repeat every 14 days
-- from it (bins: one chore for recycling weeks, one for general-waste weeks,
-- anchored a week apart).
-- -----------------------------------------------------------------------------
create table if not exists public.chores (
  id            uuid primary key default gen_random_uuid(),
  title         text not null check (char_length(btrim(title)) between 1 and 120),
  who           public.who_key not null default 'family',
  kind          text not null check (kind in ('scheduled', 'one_off')),
  frequency     text check (frequency in ('daily', 'weekly', 'fortnightly')),
  days_of_week  smallint[] check (days_of_week <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]),
  anchor_date   date,
  due_time      time,                                  -- e.g. 19:00 for "Monday night"
  notes         text,
  active        boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint chores_schedule_shape check (
    (kind = 'scheduled' and frequency is not null)
    or (kind = 'one_off' and frequency is null)
  )
);

create index if not exists chores_active_idx on public.chores (active, kind);

-- -----------------------------------------------------------------------------
-- chore_completions: one row per ticked occurrence. A scheduled chore resets
-- because the next due date has no completion yet; a one-off chore drops off
-- once it has a completion.
-- -----------------------------------------------------------------------------
create table if not exists public.chore_completions (
  id            uuid primary key default gen_random_uuid(),
  chore_id      uuid not null references public.chores (id) on delete cascade,
  due_date      date not null,
  completed_at  timestamptz not null default now(),
  completed_by  public.who_key,
  constraint chore_completions_once unique (chore_id, due_date)
);

create index if not exists chore_completions_due_idx on public.chore_completions (due_date);

-- -----------------------------------------------------------------------------
-- bills: "Mark paid" moves due_date to the next one for repeating bills
-- -----------------------------------------------------------------------------
create table if not exists public.bills (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (char_length(btrim(name)) between 1 and 120),
  amount        numeric(10, 2) not null check (amount >= 0),
  due_date      date not null,
  repeat        text not null default 'monthly'
                check (repeat in ('none', 'weekly', 'fortnightly', 'monthly', 'quarterly', 'yearly')),
  last_paid_on  date,
  paid          boolean not null default false,        -- only used by one-off ('none') bills
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists bills_due_idx on public.bills (due_date);

-- -----------------------------------------------------------------------------
-- updated_at triggers
-- -----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['events', 'shopping_items', 'meals', 'chores', 'bills'] loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format(
      'create trigger set_updated_at before update on public.%I
         for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- Row Level Security: only the signed-in household account, nobody anonymous
-- -----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'events', 'shopping_items', 'meals', 'meal_ingredients',
    'chores', 'chore_completions', 'bills'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format('drop policy if exists "Household can read and write" on public.%I', t);
    execute format(
      'create policy "Household can read and write" on public.%I
         for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- Realtime: broadcast changes to events so every device updates live
-- -----------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'events'
  ) then
    alter publication supabase_realtime add table public.events;
  end if;
end $$;
