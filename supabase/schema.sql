-- Équilibre: une ligne par objectif ou mesure quotidienne, isolée par compte.
begin;
create table if not exists public.equilibre_entries (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_key text not null check (
    entry_key ~ '^(g:(outside|sleep|water|sport|radio|reading|learn|career|english|pleasure)|d:[0-9]{4}-[0-9]{2}-[0-9]{2}:(outside|sleep|water|sport|radio|reading|learn|career|english|pleasure))$'
  ),
  value numeric not null check (value >= 0 and value <= 100000 and (entry_key not like 'g:%' or value > 0)),
  updated_at timestamptz not null default now(),
  primary key (user_id, entry_key)
);
alter table public.equilibre_entries enable row level security;
revoke all on public.equilibre_entries from anon;
revoke all on public.equilibre_entries from authenticated;
grant select, insert, update on public.equilibre_entries to authenticated;
drop policy if exists equilibre_read_own on public.equilibre_entries;
create policy equilibre_read_own on public.equilibre_entries for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists equilibre_insert_own on public.equilibre_entries;
create policy equilibre_insert_own on public.equilibre_entries for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists equilibre_update_own on public.equilibre_entries;
create policy equilibre_update_own on public.equilibre_entries for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create or replace function public.equilibre_touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists equilibre_updated_at on public.equilibre_entries;
create trigger equilibre_updated_at before update on public.equilibre_entries
for each row execute function public.equilibre_touch_updated_at();
revoke execute on function public.equilibre_touch_updated_at() from public, anon, authenticated;
commit;
