-- Kiel by Night · Brain-Cache für die ST-Karte (v1.30)
-- Eigene Tabelle, damit die Live-Anzeige (notion_cache, id = 1) unberührt bleibt. Die Edge Function liest sie erst,
-- wenn das Secret DATA_SOURCE=brain gesetzt ist. Zusätzlich eine Sicherung des heutigen Notion-Caches.
create table if not exists public.brain_cache (
  id         int primary key default 1 check (id = 1),
  payload    jsonb not null,
  fetched_at timestamptz not null default now()
);
alter table public.brain_cache enable row level security;
grant select on public.brain_cache to authenticated;
grant select, insert, update, delete on public.brain_cache to service_role;
create policy brain_cache_select_st on public.brain_cache for select to authenticated using ((select public.is_st()));

-- Sicherung des Notion-Caches vom 2026-12-16 (nur service_role, keine Policy)
create table if not exists public.notion_cache_bak_20261216 as select * from public.notion_cache;
alter table public.notion_cache_bak_20261216 enable row level security;
revoke all on public.notion_cache_bak_20261216 from anon, authenticated;

-- Zwischenablage für den Import (tools/brain-to-cache.mjs), nur service_role
create table if not exists public.brain_stage (k text primary key, v jsonb not null);
alter table public.brain_stage enable row level security;
