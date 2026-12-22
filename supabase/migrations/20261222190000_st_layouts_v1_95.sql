-- Kiel by Night · Gespeicherte Anordnungen der Storytellerkarte in der Datenbank (v1.95)
-- Bisher stand die „Cluster-Anordnung“ (Anzeigename der Figur → Position) als Datei im öffentlichen Repo und im ausgelieferten Build.
-- Damit waren die Namen der ST-Figuren für jeden lesbar. Ab jetzt liegt sie hier, lesbar und änderbar nur für den Storyteller.
--
-- Diese Datei enthält bewusst KEINE Daten: Das Repo ist öffentlich. Die Zeilen werden außerhalb des Repos eingespielt.
-- Es gibt kein DELETE-Recht: Eine Anordnung wird überschrieben, nicht gelöscht (wie bei st_figures).

create table public.st_layouts (
  label      text primary key check (length(trim(label)) > 0),        -- Beschriftung des Knopfes auf der Karte
  title      text not null default '',                                -- Hilfetext des Knopfes
  positions  jsonb not null default '{}'::jsonb check (jsonb_typeof(positions) = 'object'),  -- Anzeigename → [x, y]
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger st_layouts_touch before update on public.st_layouts
  for each row execute function public.touch_updated();

alter table public.st_layouts enable row level security;
revoke all on public.st_layouts from anon, authenticated, service_role;
grant select, insert, update on public.st_layouts to authenticated;
create policy st_layouts_all on public.st_layouts for all to authenticated using ((select public.is_st())) with check ((select public.is_st()));
-- Nicht in supabase_realtime: Die Anordnung ändert sich nur durch den Storyteller selbst.

-- ---------- Sicherung der Seite: die neue Tabelle gehört dazu ----------
-- Unverändert gegenüber 20261222160000_st_karte_v1_86, nur c_tables ist um st_layouts länger.
create or replace function public.restore_backup(p_data jsonb, p_apply boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- Reihenfolge: Eltern vor Kindern (Fremdschlüssel)
  c_tables constant text[] := array['chronicles', 'chapters', 'sessions', 'session_info', 'characters', 'session_notes', 'private_notes',
    'wiki_categories', 'wiki_pages', 'documents', 'document_links', 'player_map_nodes', 'player_map_edges', 'map_positions',
    'scenes', 'scene_npcs', 'session_rsvps', 'session_attendees', 'st_figures', 'st_relations', 'st_layouts'];
  t text := null;
  rows jsonb;
  reg regclass;
  cols text; missing text[]; pkcols text; pkfirst text; joincond text; setl text;
  n_new int; n_chg int; n_same int; ex jsonb;
  res jsonb := '{}'::jsonb;
  skipped jsonb := '[]'::jsonb;
begin
  if not public.is_st() then
    raise exception 'Nur der Storyteller darf eine Sicherung wiederherstellen.' using errcode = '42501';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' or p_data->>'format' is distinct from 'kbn-backup/1' or jsonb_typeof(p_data->'tables') is distinct from 'object' then
    raise exception 'Das ist keine Sicherung dieser Seite (Format kbn-backup/1 erwartet).' using errcode = '22023';
  end if;
  begin
    foreach t in array c_tables loop
      rows := p_data->'tables'->t;
      if rows is null then skipped := skipped || to_jsonb(t); continue; end if;
      if jsonb_typeof(rows) <> 'array' then raise exception 'Tabelle % ist keine Liste.', t using errcode = '22023'; end if;
      if jsonb_array_length(rows) = 0 then
        res := res || jsonb_build_object(t, jsonb_build_object('in_file', 0, 'new', 0, 'changed', 0, 'same', 0, 'examples', '[]'::jsonb));
        continue;
      end if;
      reg := ('public.' || quote_ident(t))::regclass;
      -- Spalten: die in der Datei vorkommen und in der Tabelle noch existieren (nicht generiert)
      select string_agg(format('%I', a.attname), ', ' order by a.attnum) into cols
        from pg_attribute a where a.attrelid = reg and a.attnum > 0 and not a.attisdropped and a.attgenerated = '' and (rows->0) ? a.attname::text;
      select coalesce(array_agg(a.attname::text), '{}') into missing
        from pg_attribute a where a.attrelid = reg and a.attnum > 0 and not a.attisdropped and not ((rows->0) ? a.attname::text);
      select string_agg(format('%I', a.attname), ', ' order by a.attnum), min(format('%I', a.attname)),
             string_agg(format('e.%1$I = n.%1$I', a.attname), ' and ' order by a.attnum)
        into pkcols, pkfirst, joincond
        from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey) where i.indrelid = reg and i.indisprimary;
      select string_agg(format('%1$I = excluded.%1$I', a.attname), ', ' order by a.attnum) into setl
        from pg_attribute a where a.attrelid = reg and a.attnum > 0 and not a.attisdropped and a.attgenerated = '' and (rows->0) ? a.attname::text
         and not exists (select 1 from pg_index i where i.indrelid = reg and i.indisprimary and a.attnum = any (i.indkey));
      if cols is null or pkcols is null then raise exception 'Tabelle % hat keine passenden Spalten.', t using errcode = '22023'; end if;
      execute format($q$
        with j as (
          select (e.%1$s is null) as is_new,
                 (e.%1$s is not null and (to_jsonb(n) - $2 - 'updated_at') <> (to_jsonb(e) - $2 - 'updated_at')) as chg,
                 coalesce(to_jsonb(n)->>'title', to_jsonb(n)->>'label', to_jsonb(n)->>'display_name', to_jsonb(n)->>'name', to_jsonb(n)->>'node_key',
                          to_jsonb(n)->>'session_number', to_jsonb(n)->>'id') as nm
          from jsonb_populate_recordset(null::public.%2$I, $1) n left join public.%2$I e on %3$s)
        select count(*) filter (where is_new), count(*) filter (where chg), count(*) filter (where not is_new and not chg),
               coalesce((select jsonb_agg(jsonb_build_object('art', case when is_new then 'neu' else 'geändert' end, 'name', nm))
                           from (select * from j where is_new or chg limit 10) q), '[]'::jsonb)
        from j $q$, pkfirst, t, joincond)
        into n_new, n_chg, n_same, ex using rows, missing;
      res := res || jsonb_build_object(t, jsonb_build_object('in_file', jsonb_array_length(rows), 'new', n_new, 'changed', n_chg, 'same', n_same, 'examples', ex));
      if n_new + n_chg > 0 then
        execute format('insert into public.%I (%s) select %s from jsonb_populate_recordset(null::public.%I, $1) on conflict (%s) do %s',
          t, cols, cols, t, pkcols, case when setl is null then 'nothing' else 'update set ' || setl end) using rows;
      end if;
    end loop;
    if not p_apply then raise exception 'kbn_dryrun' using errcode = 'P0001'; end if;
  exception when others then
    if not (sqlstate = 'P0001' and sqlerrm = 'kbn_dryrun') then
      raise exception '% (Tabelle %)', sqlerrm, coalesce(t, '?') using errcode = sqlstate;
    end if;
  end;
  return jsonb_build_object('applied', p_apply, 'backup_created_at', p_data->>'created_at', 'tables', res, 'skipped', skipped);
end;
$$;

revoke all on function public.restore_backup(jsonb, boolean) from public, anon;
grant execute on function public.restore_backup(jsonb, boolean) to authenticated;
