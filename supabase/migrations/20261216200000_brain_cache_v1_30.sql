-- Kiel by Night · Brain-Cache für die ST-Karte (v1.30, nachgetragen mit 1.34.2)
-- Die Tabelle wurde am 16.12.2026 über den Supabase-Connector angelegt (Migration brain_cache_v1_30) und hatte keine Datei im Repo.
-- Diese Datei bildet den Stand der Produktion nach und ist idempotent: auf der Produktion ändert sie nichts.
-- Inhalt: { npcs, rels } wie früher notion_cache. Geschrieben von der Edge Function brain-import, gelesen von brain-proxy (und scene-import).
create table if not exists public.brain_cache (
  id         int primary key default 1 check (id = 1),
  payload    jsonb not null,
  fetched_at timestamptz not null default now()
);
alter table public.brain_cache enable row level security;
revoke all on public.brain_cache from anon, authenticated;
grant select on public.brain_cache to authenticated;
grant select, insert, update, delete on public.brain_cache to service_role;
drop policy if exists brain_cache_select_st on public.brain_cache;
create policy brain_cache_select_st on public.brain_cache for select to authenticated using ((select public.is_st()));
