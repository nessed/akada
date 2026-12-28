-- Things an assistant deleted for a student over MCP (delete_items), kept for
-- 30 days so they can be restored in Settings, Claude. `saved` is the row as
-- it was, a session's blocks, and what pointed at it (lib/deleted-items.ts).
-- The connector saves the copy before it deletes; until this has been run it
-- deletes for good and says so. supabase/schema.sql section 3e carries the
-- same table; every statement here can be run again.

create table if not exists public.deleted_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind        text not null check (kind in ('task', 'study_session', 'note', 'quiz', 'weak_point')),
  item_id     uuid not null,
  title       text not null default '',
  course_code text not null default '',
  saved       jsonb not null check (jsonb_typeof(saved) = 'object'),
  deleted_at  timestamptz not null default now()
);

alter table public.deleted_items enable row level security;
revoke all on table public.deleted_items from anon;
grant select, insert, update, delete on table public.deleted_items to authenticated;

drop policy if exists "Users manage own deleted items" on public.deleted_items;
create policy "Users manage own deleted items"
  on public.deleted_items for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- One copy per thing, which is what the connector's upsert conflicts on.
create unique index if not exists deleted_items_user_item_unique on public.deleted_items (user_id, item_id);
create index if not exists deleted_items_user_deleted_idx on public.deleted_items (user_id, deleted_at desc);
create index if not exists deleted_items_deleted_at_idx   on public.deleted_items (deleted_at);

-- Copies go after 30 days. There is no scheduled job on a free project, so
-- each new copy clears out the old ones, whoever they belong to, a few hundred
-- at a time. It runs as the owner because row level security would only let it
-- see the caller's; it takes no input and nobody can call it on its own.
create or replace function public.akada_clear_old_deleted_items()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.deleted_items
  where id in (
    select id from public.deleted_items
    where deleted_at < now() - interval '30 days'
    order by deleted_at
    limit 500
    for update skip locked
  );
  return null;
end;
$$;

revoke all on function public.akada_clear_old_deleted_items() from public, anon, authenticated;

drop trigger if exists deleted_items_clear_old on public.deleted_items;
create trigger deleted_items_clear_old
  after insert on public.deleted_items
  for each statement execute function public.akada_clear_old_deleted_items();

notify pgrst, 'reload schema';
