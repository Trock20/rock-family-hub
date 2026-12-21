-- =============================================================================
-- Rock Family Hub – 0005: add "Tom + Laura" as a who
-- Run once in the Supabase SQL editor (safe to run again).
--
-- Every table's "who" column uses the who_key domain, so widening its list
-- here lets events and chores be for Tom + Laura.
-- =============================================================================

do $$
declare
  c record;
begin
  for c in
    select conname from pg_constraint where contypid = 'public.who_key'::regtype
  loop
    execute format('alter domain public.who_key drop constraint %I', c.conname);
  end loop;

  alter domain public.who_key add constraint who_key_check
    check (value in ('tom', 'laura', 'zoe', 'tom_laura', 'tom_zoe', 'laura_zoe', 'family'));
end $$;
