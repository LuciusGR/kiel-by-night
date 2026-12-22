-- Kiel by Night · Figuren und Beziehungen der ST-Karte in der Website-Datenbank (v1.86)
-- Bisher las die ST-Karte einen Abzug des Brains (brain_cache), Änderungen lagen im Puffer st_map_changes. Ab jetzt stehen Figuren und
-- Beziehungen hier und werden direkt bearbeitet. Das Brain-Repo gleicht sich in beide Richtungen ab (Workflow „ST-Karte abgleichen“,
-- Edge Function st-karte-sync, die nur st_sync_export() und st_sync_apply() aufruft).
--
-- Diese Datei enthält bewusst KEINE Daten: Das Repo ist öffentlich. Der erste Lauf des Abgleichs füllt die Tabellen.
-- brain_cache und st_map_changes bleiben als Rückweg stehen.
--
-- Rechte: nur der Storyteller (RLS), anon nichts. Die Tabellen gehören bewusst NICHT zu supabase_realtime.
-- Es gibt kein DELETE-Recht: „Löschen“ setzt archived_at, damit nichts unwiederbringlich verschwindet.
-- Zur Spielerkarte (player_map_nodes) gibt es bewusst keinen Verweis: Er würde verraten, welche ST-Figur hinter einem Knoten steckt.

-- ---------- Figuren ----------
-- id = bisherige notion_id: Schlüssel von map_positions (scope st), scene_npcs.notion_id und document_links (scope st). Nie ändern.
create table public.st_figures (
  id          text primary key default 'web-' || replace(gen_random_uuid()::text, '-', '') check (length(trim(id)) > 0),
  name        text not null check (length(trim(name)) > 0),
  label       text not null default '',          -- Kurzname auf der Karte (Brain: map_label)
  type        text not null default '',          -- Wesen (Kindred, Ghoul, Sterblicher …)
  sect        text not null default '',          -- Sekte in Brain-Schreibweise (Unabhaengig)
  clan        text not null default '',
  clan_sect   text not null default '',          -- Altfeld „Clan / Sekte“ des Brains, nur Anzeige
  status      text not null default '',
  category    text not null default '',
  rank        text not null default '',          -- Generation / Rang
  faction     text not null default '',
  tags        text[] not null default '{}',
  notes       text not null default '',
  archived_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger st_figures_touch before update on public.st_figures
  for each row execute function public.touch_updated();

-- ---------- Beziehungen ----------
-- Ein Ende besteht aus Figuren (ids) und/oder Klartext (Orte, Organisationen ohne Figur).
create table public.st_relations (
  id            text primary key default 'web-' || replace(gen_random_uuid()::text, '-', '') check (length(trim(id)) > 0),
  from_ids      text[] not null default '{}',
  from_texts    text[] not null default '{}',
  to_ids        text[] not null default '{}',
  to_texts      text[] not null default '{}',
  direction     text not null default 'directed' check (direction in ('directed','mutual','undirected')),
  label         text not null default '',
  description   text not null default '',
  archived_at   timestamptz,
  archived_with text references public.st_figures(id) on delete set null,  -- mit dieser Figur archiviert, kommt mit ihr zurück
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint st_relations_ends_ck check (cardinality(from_ids) + cardinality(from_texts) > 0 and cardinality(to_ids) + cardinality(to_texts) > 0)
);
create trigger st_relations_touch before update on public.st_relations
  for each row execute function public.touch_updated();

-- Enden müssen vorhandene Figuren sein (Fremdschlüssel gibt es für Listen nicht)
create function public.st_relations_check_ids() returns trigger language plpgsql set search_path = '' as $$
declare bad text;
begin
  select x into bad from unnest(new.from_ids || new.to_ids) x where not exists (select 1 from public.st_figures f where f.id = x) limit 1;
  if bad is not null then raise exception 'Figur % gibt es nicht.', bad using errcode = '23503'; end if;
  return new;
end $$;
revoke execute on function public.st_relations_check_ids() from public, anon, authenticated;
create trigger st_relations_check_ids before insert or update of from_ids, to_ids on public.st_relations
  for each row execute function public.st_relations_check_ids();

-- Figur archiviert: ihre Beziehungen gehen mit. Figur zurückgeholt: dieselben Beziehungen kommen zurück.
create function public.st_figures_archive_relations() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.archived_at is not null and old.archived_at is null then
    update public.st_relations set archived_at = new.archived_at, archived_with = new.id
     where archived_at is null and (new.id = any (from_ids) or new.id = any (to_ids));
  elsif new.archived_at is null and old.archived_at is not null then
    update public.st_relations r set archived_at = null, archived_with = null
     where r.archived_with = new.id
       and not exists (select 1 from public.st_figures f where f.archived_at is not null and f.id <> new.id and f.id = any (r.from_ids || r.to_ids));
  end if;
  return null;
end $$;
revoke execute on function public.st_figures_archive_relations() from public, anon, authenticated;
create trigger st_figures_archive_relations after update of archived_at on public.st_figures
  for each row execute function public.st_figures_archive_relations();

-- ---------- Abgleich mit dem Brain: letzter Lauf und Protokoll überschriebener Werte ----------
create table public.st_sync_state (
  id       int primary key default 1 check (id = 1),
  last_at  timestamptz not null default now(),
  summary  jsonb not null default '{}'::jsonb check (jsonb_typeof(summary) = 'object')  -- Zähler und Warnungen
);
create table public.st_sync_log (
  id         bigint generated always as identity primary key,
  at         timestamptz not null default now(),
  kind       text not null check (kind in ('figure','relation')),
  target     text not null,
  label      text not null default '',
  field      text not null default '',
  winner     text not null check (winner in ('website','brain')),
  won_value  text not null default '',
  lost_value text not null default ''
);
create index st_sync_log_at_idx on public.st_sync_log (at desc);

-- ---------- Rechte ----------
alter table public.st_figures    enable row level security;
alter table public.st_relations  enable row level security;
alter table public.st_sync_state enable row level security;
alter table public.st_sync_log   enable row level security;
revoke all on public.st_figures, public.st_relations, public.st_sync_state, public.st_sync_log from anon, authenticated, service_role;
grant select, insert, update on public.st_figures, public.st_relations to authenticated;
grant select on public.st_sync_state, public.st_sync_log to authenticated;
grant select on public.st_figures to service_role;   -- scene-import verknüpft NPCs; alles andere nur über die Funktionen unten
create policy st_figures_all on public.st_figures for all to authenticated using ((select public.is_st())) with check ((select public.is_st()));
create policy st_relations_all on public.st_relations for all to authenticated using ((select public.is_st())) with check ((select public.is_st()));
create policy st_sync_state_select on public.st_sync_state for select to authenticated using ((select public.is_st()));
create policy st_sync_log_select on public.st_sync_log for select to authenticated using ((select public.is_st()));

-- ---------- Schnittstelle des Abgleichs (nur service_role, aufgerufen von der Edge Function st-karte-sync) ----------
create function public.st_sync_export() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'format', 'kbn-st-karte/1', 'exported_at', now(),
    'figures',   coalesce((select jsonb_agg(to_jsonb(f) order by f.id) from public.st_figures f), '[]'::jsonb),
    'relations', coalesce((select jsonb_agg(to_jsonb(r) order by r.id) from public.st_relations r), '[]'::jsonb),
    'state',     (select to_jsonb(s) from public.st_sync_state s where s.id = 1));
$$;

-- p = { figures: [{ id, expect, archived, set: {Spalte: Wert} }], relations: [dasselbe], log: [...], summary: {...} }
-- expect = updated_at aus dem Export (null = neu anlegen). Hat sich eine Zeile seither geändert, bricht alles mit 40001 ab
-- und der Abgleich fängt von vorn an. Alles läuft in einer Transaktion.
create function public.st_sync_apply(p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  x jsonb; cur jsonb; t text; pass int; n int; done int := 0;
  f public.st_figures; r public.st_relations;
begin
  if p is null or jsonb_typeof(p) <> 'object' or p->>'format' is distinct from 'kbn-st-karte/1' then
    raise exception 'Format kbn-st-karte/1 erwartet.' using errcode = '22023';
  end if;
  lock table public.st_figures, public.st_relations in share row exclusive mode;
  -- Zuerst alles prüfen, dann schreiben: Beim Schreiben fassen die Trigger auch andere Zeilen der Liste an
  foreach t in array array['figures', 'relations'] loop
    for x in select value from jsonb_array_elements(coalesce(p->t, '[]'::jsonb)) loop
      if coalesce(x->>'id', '') = '' then raise exception 'Eintrag ohne id.' using errcode = '22023'; end if;
      if t = 'relations' then select to_jsonb(q) into cur from public.st_relations q where q.id = x->>'id';
      else select to_jsonb(q) into cur from public.st_figures q where q.id = x->>'id'; end if;
      if (cur is null) <> (x->>'expect' is null) or (cur is not null and (cur->>'updated_at')::timestamptz <> (x->>'expect')::timestamptz) then
        raise exception 'Eintrag % wurde inzwischen geändert.', x->>'id' using errcode = '40001';
      end if;
    end loop;
  end loop;
  -- 1 Figuren anlegen, ändern, zurückholen · 2 Beziehungen · 3 Figuren archivieren (nimmt ihre Beziehungen mit)
  for pass in 1..3 loop
    t := case when pass = 2 then 'relations' else 'figures' end;
    for x in select value from jsonb_array_elements(coalesce(p->t, '[]'::jsonb)) loop
      if pass <> 2 and coalesce((x->>'archived')::boolean, false) <> (pass = 3) then continue; end if;
      if pass = 2 then select to_jsonb(q) into cur from public.st_relations q where q.id = x->>'id';
      else select to_jsonb(q) into cur from public.st_figures q where q.id = x->>'id'; end if;
      if pass = 2 then
        r := jsonb_populate_record(null::public.st_relations,
          coalesce(cur, '{"from_ids":[],"from_texts":[],"to_ids":[],"to_texts":[],"direction":"directed","label":"","description":""}'::jsonb) || (coalesce(x->'set', '{}'::jsonb) - 'id' - 'created_at' - 'updated_at' - 'archived_at' - 'archived_with'));
        if cur is null then
          insert into public.st_relations(id, from_ids, from_texts, to_ids, to_texts, direction, label, description, archived_at)
          values (x->>'id', r.from_ids, r.from_texts, r.to_ids, r.to_texts, r.direction, r.label, r.description, case when (x->>'archived')::boolean then now() end);
        else
          update public.st_relations q set from_ids = r.from_ids, from_texts = r.from_texts, to_ids = r.to_ids, to_texts = r.to_texts, direction = r.direction,
            label = r.label, description = r.description, archived_at = case when (x->>'archived')::boolean then coalesce(q.archived_at, now()) end, archived_with = null
          where q.id = x->>'id';
        end if;
      else
        f := jsonb_populate_record(null::public.st_figures,
          coalesce(cur, '{"label":"","type":"","sect":"","clan":"","clan_sect":"","status":"","category":"","rank":"","faction":"","tags":[],"notes":""}'::jsonb) || (coalesce(x->'set', '{}'::jsonb) - 'id' - 'created_at' - 'updated_at' - 'archived_at'));
        if cur is null then
          insert into public.st_figures(id, name, label, type, sect, clan, clan_sect, status, category, rank, faction, tags, notes, archived_at)
          values (x->>'id', f.name, f.label, f.type, f.sect, f.clan, f.clan_sect, f.status, f.category, f.rank, f.faction, f.tags, f.notes, case when pass = 3 then now() end);
        else
          update public.st_figures q set name = f.name, label = f.label, type = f.type, sect = f.sect, clan = f.clan, clan_sect = f.clan_sect, status = f.status,
            category = f.category, rank = f.rank, faction = f.faction, tags = f.tags, notes = f.notes, archived_at = case when pass = 3 then coalesce(q.archived_at, now()) end
          where q.id = x->>'id';
        end if;
      end if;
      done := done + 1;
    end loop;
  end loop;
  insert into public.st_sync_log(kind, target, label, field, winner, won_value, lost_value)
    select l->>'kind', l->>'target', coalesce(l->>'label', ''), coalesce(l->>'field', ''), l->>'winner', coalesce(l->>'won_value', ''), coalesce(l->>'lost_value', '')
      from jsonb_array_elements(coalesce(p->'log', '[]'::jsonb)) l;
  get diagnostics n = row_count;
  insert into public.st_sync_state(id, last_at, summary) values (1, now(), coalesce(p->'summary', '{}'::jsonb))
    on conflict (id) do update set last_at = excluded.last_at, summary = excluded.summary;
  return jsonb_build_object('ok', true, 'written', done, 'logged', n);
end $$;
revoke all on function public.st_sync_export() from public, anon, authenticated;
revoke all on function public.st_sync_apply(jsonb) from public, anon, authenticated;
grant execute on function public.st_sync_export() to service_role;
grant execute on function public.st_sync_apply(jsonb) to service_role;

-- ---------- Sicherung der Seite: die neuen Tabellen gehören dazu ----------
-- Unverändert gegenüber 20261220160000_restore_backup_v1_61, nur c_tables ist um st_figures und st_relations länger.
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
    'scenes', 'scene_npcs', 'session_rsvps', 'session_attendees', 'st_figures', 'st_relations'];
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
