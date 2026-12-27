-- =============================================================================
-- Rock Family Hub – 0009: drag-to-reorder for the shopping list and quick add
-- Run once in the Supabase SQL editor (safe to run again).
--
-- shopping_items gets a position (lowest first). Positions are fractional, so
-- moving one item only rewrites that item: it takes a value between its new
-- neighbours. New items go on top (below the current lowest position).
-- quick_add_items.position becomes fractional for the same reason.
-- =============================================================================

alter table public.shopping_items add column if not exists position double precision;

-- Existing items keep today's order (newest first).
update public.shopping_items
set position = -extract(epoch from created_at)
where position is null;

alter table public.shopping_items alter column position set default 0;
alter table public.shopping_items alter column position set not null;

create index if not exists shopping_items_position_idx on public.shopping_items (done, position);

alter table public.quick_add_items alter column position type double precision;
