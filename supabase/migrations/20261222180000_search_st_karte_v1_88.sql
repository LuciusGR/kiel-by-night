-- Kiel by Night · Serverseitige Suche, Stand 1.88.0 (ersetzt die Fassung aus 1.61.0)
-- Neu: Gruppe „ST-Karte“ (Figuren aus st_figures, nur Storyteller, ohne Archivierte) und Umlaut-Faltung
-- (ae/oe/ue/ss finden ä/ö/ü/ß und umgekehrt).
-- Ursprung: Serverseitige Suche (1.61.0)
-- public.search_all(q, per_group) durchsucht Charaktere, Sessions, Notizen, Wiki, Dokumente, Spielerkarte,
-- private Notizen und (nur ST) Szenen per Volltext (deutsche Wortstämme, Wortanfänge) oder Teilstring.
-- SECURITY INVOKER: Zeilen- und Spaltenrechte (RLS) des aufrufenden Kontos gelten unverändert, die Suche
-- findet nur, was das Konto auch lesen darf. Alle Wörter müssen vorkommen.
create or replace function public.search_all(q text, per_group int default 40)
returns table (grp text, ref text, ref_num int, title text, sub text, snippet text, total bigint)
language plpgsql stable security invoker set search_path = public, pg_temp
as $$
declare
  words text[];
  tq tsquery;
  tq_text text;
  lim int := greatest(1, least(coalesce(per_group, 40), 100));
begin
  if q is null or length(trim(q)) < 2 then return; end if;
  words := array(select w from regexp_split_to_table(lower(trim(left(q, 200))), '\s+') w where w <> '' limit 8);
  -- Rangfolge nach Wortstämmen; Sonderzeichen entfernt, damit die Anfrage nie ungültig wird
  select string_agg(quote_literal(c), ' & ') into tq_text
  from (select regexp_replace(w, '[^[:alnum:]äöüßÄÖÜ]', '', 'g') c from unnest(words) w) x where c <> '';
  tq := coalesce(to_tsquery('german', tq_text), ''::tsquery);
  return query
  with cand as (
    select 'Charaktere'::text g, 1 o, c.id::text r, null::int n, coalesce(nullif(c.name, ''), 'Unbenannt') t, c.clan s,
           concat_ws(' ', c.clan, c.sheet #>> '{concept}', c.sheet #>> '{notes}') b, ''::text x
      from public.characters c
     where c.status = 'approved' and (public.is_st() or c.owner_id = auth.uid() or c.visible is not false)
    union all
    select 'Sessions', 2, null, s.number, 'Session ' || s.number || case when s.title <> '' then ' · ' || s.title else '' end,
           coalesce(to_char(s.play_date, 'DD.MM.YYYY'), ''), '', '' from public.sessions s
    union all
    select 'Sessions', 2, null, i.session_number, 'Session ' || i.session_number || coalesce(' · ' || nullif(s.title, ''), ''),
           'Zusammenfassung', concat_ws(' ', i.ingame_date, i.summary), ''
      from public.session_info i left join public.sessions s on s.number = i.session_number
     where i.summary <> '' or i.ingame_date <> ''
    union all
    select 'Session-Notizen', 3, null, n.session_number, 'Session ' || n.session_number || coalesce(' · ' || nullif(s.title, ''), ''),
           coalesce(p.display_name, ''), n.body, ''
      from public.session_notes n left join public.sessions s on s.number = n.session_number left join public.profiles p on p.id = n.author_id
    union all
    select 'Wiki', 4, w.id::text, null, w.title,
           concat_ws(' · ', k.name, nullif(array_to_string(array(select '#' || z from unnest(w.tags) z), ' '), '')), w.body, array_to_string(w.tags, ' ')
      from public.wiki_pages w left join public.wiki_categories k on k.id = w.category_id
    union all
    select 'Dokumente', 5, d.id::text, null, d.title, case when d.draft then 'Entwurf' else d.file_name end, d.description, d.file_name from public.documents d
    union all
    select 'Spielerkarte', 6, m.id::text, null, m.label, concat_ws(' · ', nullif(m.type, ''), nullif(m.sect, '')), m.description, array_to_string(m.tags, ' ') from public.player_map_nodes m
    union all
    select 'Private Notizen', 7, v.id::text, null, coalesce(nullif(v.title, ''), 'Ohne Titel'),
           case when v.owner_id = auth.uid() then '' else coalesce(p.display_name, '') end, v.body, ''
      from public.private_notes v left join public.profiles p on p.id = v.owner_id
    union all
    select 'Szenen', 8, sc.id::text, sc.session_number, sc.title,
           case when sc.session_number is null then 'Vorrat' else 'Session ' || sc.session_number end,
           concat_ws(' · ', sc.place, sc.mood, sc.goal, sc.antagonist, sc.body, sc.details, sc.threads::text, sc.outcomes::text,
             (select string_agg(concat_ws(' ', nn.name, nn.motivation), ' · ') from public.scene_npcs nn where nn.scene_id = sc.id)), ''
      from public.scenes sc where public.is_st()
    union all
    select 'ST-Karte', 9, f.id, null, f.name,
           concat_ws(' · ', nullif(f.type, ''), nullif(f.clan, ''), nullif(f.sect, '')),
           concat_ws(' · ', f.label, f.clan_sect, f.status, f.category, f.rank, f.faction, array_to_string(f.tags, ' '), f.notes), f.label
      from public.st_figures f where public.is_st() and f.archived_at is null
  ), hay as (
    select cand.*, lower(concat_ws(' ', t, s, b, x)) || ' ' || replace(replace(replace(replace(lower(concat_ws(' ', t, s, b, x)), 'ä', 'ae'), 'ö', 'oe'), 'ü', 'ue'), 'ß', 'ss') h from cand
  ), hit as (
    select hay.*,
           ts_rank(setweight(to_tsvector('german', hay.t), 'A') || setweight(to_tsvector('german', concat_ws(' ', hay.s, hay.x)), 'B')
                   || setweight(to_tsvector('german', coalesce(hay.b, '')), 'C'), tq) rk
      from hay
     where not exists (
       select 1 from unnest(words) w
        where strpos(hay.h, w) = 0
          and strpos(hay.h, replace(replace(replace(replace(w, 'ä', 'ae'), 'ö', 'oe'), 'ü', 'ue'), 'ß', 'ss')) = 0
          and not case when regexp_replace(w, '[^[:alnum:]äöüßÄÖÜ]', '', 'g') = '' then false
                       else to_tsvector('simple', hay.h) @@ to_tsquery('simple', regexp_replace(w, '[^[:alnum:]äöüßÄÖÜ]', '', 'g') || ':*')   -- Wortanfang
                         or to_tsvector('german', hay.h) @@ to_tsquery('german', regexp_replace(w, '[^[:alnum:]äöüßÄÖÜ]', '', 'g')) end)  -- Wortstamm (Mehrzahl, Beugung)
  ), ranked as (
    select hit.*, row_number() over (partition by hit.g order by hit.rk desc, hit.t) rn, count(*) over (partition by hit.g) cnt from hit
  )
  select r.g, r.r, r.n, r.t, r.s,
         -- Ausschnitt um den ersten Treffer (Text bleibt Klartext, Hervorhebung macht der Browser)
         case when r.b is null or r.b = '' then '' else
           substr(regexp_replace(r.b, '\s+', ' ', 'g'),
                  greatest(1, coalesce(nullif(strpos(lower(regexp_replace(r.b, '\s+', ' ', 'g')), words[1]), 0), 1) - 50), 170) end,
         r.cnt
    from ranked r where r.rn <= lim order by r.o, r.rk desc, r.t;
end $$;
revoke execute on function public.search_all(text, int) from public, anon;
grant execute on function public.search_all(text, int) to authenticated;
