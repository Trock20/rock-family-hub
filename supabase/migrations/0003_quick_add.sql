-- =============================================================================
-- Rock Family Hub – 0003: saved quick-add options for the Shopping screen
-- Run once in the Supabase SQL editor (safe to run again).
--
-- The quick-add chips used to be fixed in the app. Now they live here, so
-- options added on the iPad also appear on both phones and stay put.
-- =============================================================================

create table if not exists public.quick_add_items (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 60),
  position    integer not null default 0,              -- chip order, lowest first
  created_at  timestamptz not null default now()
);

-- One chip per item, whatever the capitals or spacing ("milk" = "Milk ").
create unique index if not exists quick_add_items_name_key
  on public.quick_add_items (lower(btrim(name)));

-- Same rules as every other table: only the signed-in household account.
alter table public.quick_add_items enable row level security;
revoke all on table public.quick_add_items from anon;
grant select, insert, update, delete on table public.quick_add_items to authenticated;
drop policy if exists "Household can read and write" on public.quick_add_items;
create policy "Household can read and write" on public.quick_add_items
  for all to authenticated using (true) with check (true);

-- Live updates between devices.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'quick_add_items'
  ) then
    alter publication supabase_realtime add table public.quick_add_items;
  end if;
end $$;

-- Start with the usual staples, only if the table is empty.
insert into public.quick_add_items (name, position)
select name, position
from (values
  ('Milk', 1), ('Bread', 2), ('Eggs', 3), ('Bananas', 4),
  ('Coffee', 5), ('Nappies', 6), ('Yoghurt', 7), ('Butter', 8)
) as defaults(name, position)
where not exists (select 1 from public.quick_add_items);
