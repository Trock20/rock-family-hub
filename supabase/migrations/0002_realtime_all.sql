-- =============================================================================
-- Rock Family Hub – 0002: live updates for every shared table
-- Run once in the Supabase SQL editor (safe to run again).
--
-- 0001 only broadcast changes to events. The shopping list, meal plan, chores
-- and bills are shared between the iPad and both phones too, so broadcast them
-- as well. Row Level Security still applies: only the signed-in household
-- account receives anything.
-- =============================================================================

do $$
declare
  t text;
begin
  foreach t in array array[
    'shopping_items', 'meals', 'meal_ingredients',
    'chores', 'chore_completions', 'bills'
  ] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
