-- =============================================================================
-- Rock Family Hub – 0004: lunches as well as dinners on the meal plan
-- Run once in the Supabase SQL editor (safe to run again).
--
-- meals used to allow one meal per day. Each meal now has a slot, "lunch" or
-- "dinner", and a day can have one of each. Existing meals become dinners.
-- =============================================================================

alter table public.meals
  add column if not exists slot text not null default 'dinner';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'meals_slot_check') then
    alter table public.meals
      add constraint meals_slot_check check (slot in ('lunch', 'dinner'));
  end if;
end $$;

-- Drop the old "one meal per day" rule, whatever it was named...
do $$
declare
  c record;
begin
  for c in
    select con.conname
    from pg_constraint con
    join pg_attribute att
      on att.attrelid = con.conrelid and att.attnum = any (con.conkey)
    where con.conrelid = 'public.meals'::regclass
      and con.contype = 'u'
      and array_length(con.conkey, 1) = 1
      and att.attname = 'date'
  loop
    execute format('alter table public.meals drop constraint %I', c.conname);
  end loop;
end $$;

-- ...and replace it with "one lunch and one dinner per day".
create unique index if not exists meals_date_slot_key on public.meals (date, slot);
