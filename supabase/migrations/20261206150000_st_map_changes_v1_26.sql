-- Kiel by Night · Puffertabelle für Änderungen an der ST-Karte (v1.26)
-- Der Storyteller ändert die Beziehungskarte (NPCs und Beziehungen aus Notion) nicht direkt in Notion, sondern
-- sammelt die Änderungen hier. Die Karte zeigt sie als Überlagerung. Später geht der Stapel (Batch) als Ganzes
-- nach Notion; danach wird er als "übernommen" markiert. Notion bleibt für die Website nur lesbar.
--
-- kind     npc_create | npc_update | npc_delete | rel_create | rel_update | rel_delete
-- target   Notion-Seiten-ID (ohne Bindestriche) bei update/delete; leer bei create
-- payload  geänderte Felder, Schlüssel = Notion-Eigenschaften ("Name", "Sekte", "Von (NPC)", ...)
-- before   Stand der Felder beim Vormerken (zur Prüfung auf Konflikte beim Übernehmen)
-- Rechte: nur der Storyteller (RLS), anon nichts. Policies +1 (69).

create table public.st_map_changes (
  id           uuid primary key default gen_random_uuid(),
  kind         text not null check (kind in ('npc_create','npc_update','npc_delete','rel_create','rel_update','rel_delete')),
  target       text,
  target_label text not null default '',
  payload      jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  before       jsonb not null default '{}'::jsonb check (jsonb_typeof(before) = 'object'),
  status       text not null default 'pending' check (status in ('pending','applied')),
  note         text not null default '',
  created_by   uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  applied_at   timestamptz,
  -- update/delete brauchen ein Ziel, create keines
  constraint st_map_changes_target_ck check ((kind in ('npc_create','rel_create')) = (target is null))
);
create index st_map_changes_status_idx on public.st_map_changes (status, created_at);
create trigger st_map_changes_touch before update on public.st_map_changes
  for each row execute function public.touch_updated();

alter table public.st_map_changes enable row level security;
revoke all on public.st_map_changes from anon, authenticated;
grant select, insert, update, delete on public.st_map_changes to authenticated;
create policy st_map_changes_all on public.st_map_changes
  for all to authenticated using ((select public.is_st())) with check ((select public.is_st()));
